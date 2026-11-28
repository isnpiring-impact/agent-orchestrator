import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";

// Keeps the Supabase sign-in session fresh. Without this, people would be signed out after an hour.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, anon } = supabaseEnv();
  if (!url || !anon) return response;
  const supa = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supa.auth.getUser();
  return response;
}

// Skip static files and the MCP endpoint (agents use a key, not a cookie).
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/mcp|skill|\\.well-known|oauth|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"] };
