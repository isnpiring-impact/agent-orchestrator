import { json, oauthError, okRedirect, preflight, registerClient } from "@/lib/oauth";

export const dynamic = "force-dynamic";

// RFC 7591 dynamic client registration. Stateless: the client_id is a signed copy of what the client registered.
// Only public clients (PKCE, no client secret) are supported.
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return oauthError("invalid_client_metadata", "Send a JSON body."); }
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris : [];
  if (uris.length < 1 || uris.length > 10 || !uris.every((u) => typeof u === "string" && okRedirect(u))) {
    return oauthError("invalid_redirect_uri", "redirect_uris must be 1 to 10 https, loopback http, or app-scheme URLs without a fragment.");
  }
  const name = (typeof b.client_name === "string" ? b.client_name : "An app").replace(/[\u0000-\u001f]/g, "").slice(0, 80) || "An app";
  return json(
    {
      client_id: registerClient(name, uris as string[]),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name,
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    201,
  );
}
export const OPTIONS = preflight;
