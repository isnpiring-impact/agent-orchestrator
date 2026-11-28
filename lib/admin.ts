import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

// Server-only client with the service role. Null means "no Supabase": local dev uses memory.
const { url, service } = supabaseEnv();
export const admin = url && service ? createClient(url, service, { auth: { persistSession: false } }) : null;
export const storageMode = admin ? "supabase" : "memory";
