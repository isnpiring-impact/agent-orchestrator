import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";

export async function POST(req: Request) {
  const { url, anon } = supabaseEnv();
  if (url && anon) {
    const jar = await cookies();
    const supa = createServerClient(url, anon, {
      cookies: { getAll: () => jar.getAll(), setAll: (list) => list.forEach((c) => jar.set(c.name, c.value, c.options)) },
    });
    await supa.auth.signOut();
  }
  return NextResponse.redirect(new URL("/", req.url), 303);
}
