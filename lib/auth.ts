import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { isProd, supabaseEnv } from "./env";
import { userIdForKey } from "./keys";
import { originOf, userIdFromAccessToken } from "./oauth";

export type User = { id: string; email: string };
const DEV_USER: User = { id: "dev", email: "dev@local" };

// The signed-in person (Google sign-in via Supabase). With no Supabase configured, local dev gets a dev user.
export async function sessionUser(): Promise<User | null> {
  const { url, anon } = supabaseEnv();
  if (!url || !anon) return isProd() ? null : DEV_USER;
  const jar = await cookies();
  const supa = createServerClient(url, anon, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try { list.forEach((c) => jar.set(c.name, c.value, c.options)); } catch { /* read-only in server components; proxy.ts refreshes */ }
      },
    },
  });
  const { data } = await supa.auth.getUser();
  return data.user ? { id: data.user.id, email: data.user.email ?? "" } : null;
}

// Agents authenticate with their owner's personal key or an OAuth access token made from it. The dashboard uses the session cookie.
export async function authUser(req: Request): Promise<User | null> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) {
    // OAuth access tokens (from /oauth/token) start with "aot."; a dot never appears in a personal key.
    const id = bearer.startsWith("aot.") ? await userIdFromAccessToken(bearer) : await userIdForKey(bearer);
    return id ? { id, email: "" } : null; // a wrong key never falls back to the cookie
  }
  return sessionUser();
}

export const hasBearer = (req: Request) => /^Bearer\s+\S/i.test(req.headers.get("authorization") ?? "");

// The WWW-Authenticate header is how MCP clients discover OAuth (RFC 9728): it points at the protected-resource metadata.
export const unauthorized = (req?: Request) =>
  Response.json(
    { error: "Unauthorized. Send your personal key as: Authorization: Bearer <key>, or connect with OAuth. Find your key in the dashboard under Connect." },
    {
      status: 401,
      headers: req
        ? { "WWW-Authenticate": `Bearer realm="agent-orchestra", resource_metadata="${originOf(req)}/.well-known/oauth-protected-resource"${hasBearer(req) ? ', error="invalid_token"' : ""}` }
        : {},
    },
  );
