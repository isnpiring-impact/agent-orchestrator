import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { isProd, supabaseEnv } from "./env";
import { userIdForKey } from "./keys";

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

// Agents authenticate with their owner's personal key. The dashboard uses the session cookie.
export async function authUser(req: Request): Promise<User | null> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) {
    const id = await userIdForKey(bearer);
    return id ? { id, email: "" } : null; // a wrong key never falls back to the cookie
  }
  return sessionUser();
}

export const unauthorized = () =>
  Response.json({ error: "Unauthorized. Send your personal key as: Authorization: Bearer <key>. Find it in the dashboard under Connect." }, { status: 401 });
