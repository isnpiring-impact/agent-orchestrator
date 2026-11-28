import { hashKey, userIdForKey } from "@/lib/keys";
import { issueTokens, json, oauthError, pkceOk, preflight, readClient, stillValid, verify } from "@/lib/oauth";

export const dynamic = "force-dynamic";

async function params(req: Request): Promise<Record<string, string>> {
  const ct = req.headers.get("content-type") ?? "";
  try {
    if (ct.includes("json")) {
      const b = (await req.json()) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(b).filter(([, v]) => typeof v === "string")) as Record<string, string>;
    }
    return Object.fromEntries(new URLSearchParams(await req.text()));
  } catch {
    return {};
  }
}

function basicAuth(req: Request): { id: string; secret: string } | null {
  const h = req.headers.get("authorization");
  if (!h || !/^Basic\s/i.test(h)) return null;
  const [id, ...rest] = Buffer.from(h.slice(6).trim(), "base64").toString("utf8").split(":");
  return { id: decodeURIComponent(id ?? ""), secret: decodeURIComponent(rest.join(":")) };
}

export async function POST(req: Request) {
  const p = await params(req);
  switch (p.grant_type) {
    // The normal MCP client flow: swap the one-time code (plus the PKCE verifier) for tokens.
    case "authorization_code": {
      const code = verify("code", p.code ?? "");
      if (!code || !(await stillValid(code))) return oauthError("invalid_grant", "The code is invalid, expired, or the key was rotated.");
      if (code.cid !== p.client_id || !readClient(p.client_id ?? "")) return oauthError("invalid_grant", "The code was issued to a different client.");
      if (code.ru !== p.redirect_uri) return oauthError("invalid_grant", "redirect_uri does not match the authorization request.");
      if (!pkceOk(p.code_verifier ?? "", String(code.cc))) return oauthError("invalid_grant", "PKCE verification failed.");
      return json(issueTokens(String(code.uid), String(code.kh), String(code.cid), true));
    }
    // Keep a connection alive without asking the person again. Fails once the key has been rotated.
    case "refresh_token": {
      const rt = verify("rt", p.refresh_token ?? "");
      if (!rt || !(await stillValid(rt))) return oauthError("invalid_grant", "The refresh token is invalid, expired, or the key was rotated.");
      return json(issueTokens(String(rt.uid), String(rt.kh), rt.cid ? String(rt.cid) : null, true));
    }
    // Non-interactive: the personal API key is the client secret. Returns a 1 hour access token and no refresh token.
    case "client_credentials": {
      const basic = basicAuth(req);
      const key = (basic?.secret || p.client_secret || p.api_key || "").trim();
      const uid = key ? await userIdForKey(key) : null;
      if (!uid) return oauthError("invalid_client", "Send your personal API key as client_secret (form body or HTTP Basic password).", 401);
      return json(issueTokens(uid, hashKey(key).slice(0, 16), null, false));
    }
    default:
      return oauthError("unsupported_grant_type", "Supported: authorization_code, refresh_token, client_credentials.");
  }
}
export const OPTIONS = preflight;
