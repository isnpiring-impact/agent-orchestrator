import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { currentKeyFingerprint } from "./keys";
import { supabaseEnv } from "./env";

// OAuth 2.1 pieces for MCP clients. Everything is a signed, self-contained token, so no database table is needed.
// Rotating a user's personal key invalidates every token issued from it (each carries a key fingerprint).
export const SCOPE = "mcp";
export const AT_TTL = 60 * 60; // access token: 1 hour
export const RT_TTL = 14 * 24 * 60 * 60; // refresh token: 14 days
export const CODE_TTL = 60; // authorization code: 60 seconds
const CLIENT_TTL = 365 * 24 * 60 * 60;

const now = () => Math.floor(Date.now() / 1000);
const secret = () => createHash("sha256").update("ao-oauth:" + (supabaseEnv().service ?? "dev")).digest();
const mac = (data: string) => createHmac("sha256", secret()).update(data).digest();

export type Kind = "client" | "code" | "at" | "rt";
export type Claims = { t: Kind; exp: number } & Record<string, unknown>;
const PREFIX: Record<Kind, string> = { client: "aoc", code: "aocode", at: "aot", rt: "aor" };

export function sign(kind: Kind, claims: Record<string, unknown>, ttl: number): string {
  const body = Buffer.from(JSON.stringify({ ...claims, t: kind, exp: now() + ttl })).toString("base64url");
  return `${PREFIX[kind]}.${body}.${mac(PREFIX[kind] + "." + body).toString("base64url")}`;
}

export function verify(kind: Kind, token: string): Claims | null {
  const [prefix, body, sig, extra] = token.split(".");
  if (extra !== undefined || prefix !== PREFIX[kind] || !body || !sig) return null;
  const want = mac(prefix + "." + body);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Claims;
    return c.t === kind && typeof c.exp === "number" && c.exp >= now() ? c : null;
  } catch {
    return null;
  }
}

// An access token only works while the user's key is unchanged.
export async function userIdFromAccessToken(token: string): Promise<string | null> {
  const c = verify("at", token);
  if (!c || typeof c.uid !== "string" || typeof c.kh !== "string") return null;
  return (await currentKeyFingerprint(c.uid)) === c.kh ? c.uid : null;
}

export async function stillValid(c: Claims): Promise<boolean> {
  return typeof c.uid === "string" && typeof c.kh === "string" && (await currentKeyFingerprint(c.uid)) === c.kh;
}

export function issueTokens(uid: string, kh: string, cid: string | null, withRefresh: boolean) {
  return {
    access_token: sign("at", { uid, kh, cid }, AT_TTL),
    token_type: "Bearer",
    expires_in: AT_TTL,
    scope: SCOPE,
    ...(withRefresh ? { refresh_token: sign("rt", { uid, kh, cid }, RT_TTL) } : {}),
  };
}

// PKCE (S256 only): base64url(sha256(verifier)) must equal the challenge.
export const pkceOk = (verifier: string, challenge: string) =>
  verifier.length >= 43 && verifier.length <= 128 && createHash("sha256").update(verifier).digest("base64url") === challenge;

// Redirect URIs a client may register: https, loopback http, or an app's custom scheme. Never script-like schemes.
export function okRedirect(u: string): boolean {
  if (typeof u !== "string" || u.length > 2048) return false;
  let p: URL;
  try { p = new URL(u); } catch { return false; }
  if (["javascript:", "data:", "file:", "vbscript:", "blob:", "about:"].includes(p.protocol) || p.hash) return false;
  if (p.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(p.hostname);
  return true;
}

export const registerClient = (name: string, redirectUris: string[]) => sign("client", { name, ru: redirectUris }, CLIENT_TTL);

export function readClient(clientId: string): { name: string; uris: string[] } | null {
  const c = verify("client", clientId);
  if (!c || !Array.isArray(c.ru)) return null;
  return { name: String(c.name ?? "An app"), uris: (c.ru as unknown[]).filter((x): x is string => typeof x === "string") };
}

// Public origin of this deployment (behind Vercel the forwarded headers carry the real host).
export function originOf(req: Request): string {
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || u.host;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || u.protocol.replace(":", "");
  return `${proto}://${host}`;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version" };
export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { ...CORS, "Cache-Control": "no-store", Pragma: "no-cache", ...headers } });
export const preflight = () => new Response(null, { status: 204, headers: { ...CORS, "Access-Control-Max-Age": "86400" } });
export const oauthError = (error: string, description: string, status = 400) => json({ error, error_description: description }, status);
