import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";

// Google sends people back here with a one-time code. We swap it for a session cookie.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const code = u.searchParams.get("code");
  const next = u.searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const { url, anon } = supabaseEnv();
  if (!code || !url || !anon) return NextResponse.redirect(new URL("/login?error=callback", u.origin));

  const jar = await cookies();
  const supa = createServerClient(url, anon, {
    cookies: { getAll: () => jar.getAll(), setAll: (list) => list.forEach((c) => jar.set(c.name, c.value, c.options)) },
  });
  const { error } = await supa.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=callback", u.origin));
  return NextResponse.redirect(new URL(safeNext, u.origin));
}
