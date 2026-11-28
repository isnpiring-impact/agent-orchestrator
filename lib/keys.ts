import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { admin } from "./admin";
import { isProd, supabaseEnv } from "./env";

// One personal API key per user. We look keys up by hash, and keep an encrypted copy so the
// dashboard can put the key into the user's copy prompt. Rotating the key invalidates the old one.
export const DEV_KEY = "ao_dev_local_key";

const secret = () => createHash("sha256").update("ao-keys:" + (supabaseEnv().service ?? "dev")).digest();
const hash = (k: string) => createHash("sha256").update(k).digest("hex");
export const hashKey = hash;
const b64 = (b: Buffer) => b.toString("base64url");

function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map(b64).join(".");
}

function decrypt(s: string): string {
  const [iv, tag, enc] = s.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", secret(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export type KeyInfo = { key: string; key_prefix: string };

export async function rotateKey(userId: string): Promise<KeyInfo> {
  if (!admin) return { key: DEV_KEY, key_prefix: DEV_KEY.slice(0, 8) };
  const key = "ao_" + randomBytes(24).toString("base64url");
  const { error } = await admin.from("api_keys").upsert({ user_id: userId, key_hash: hash(key), key_enc: encrypt(key), key_prefix: key.slice(0, 8), created_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return { key, key_prefix: key.slice(0, 8) };
}

export async function ensureKey(userId: string): Promise<KeyInfo> {
  if (!admin) return { key: DEV_KEY, key_prefix: DEV_KEY.slice(0, 8) };
  const { data, error } = await admin.from("api_keys").select("key_enc, key_prefix").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) {
    try {
      return { key: decrypt(data.key_enc), key_prefix: data.key_prefix };
    } catch {
      /* encryption secret changed: fall through and issue a fresh key */
    }
  }
  return rotateKey(userId);
}

export async function userIdForKey(key: string): Promise<string | null> {
  if (!admin) return !isProd() && key === DEV_KEY ? "dev" : null; // the dev key only exists for local development
  if (!key.startsWith("ao_")) return null;
  const { data } = await admin.from("api_keys").select("user_id").eq("key_hash", hash(key)).maybeSingle();
  if (data) void admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("user_id", data.user_id);
  return data?.user_id ?? null;
}

// First 16 hex chars of the hash of the user's CURRENT key. OAuth tokens carry this, so rotating the key revokes them.
export async function currentKeyFingerprint(userId: string): Promise<string | null> {
  if (!admin) return !isProd() && userId === "dev" ? hash(DEV_KEY).slice(0, 16) : null;
  const { data } = await admin.from("api_keys").select("key_hash").eq("user_id", userId).maybeSingle();
  return data ? (data.key_hash as string).slice(0, 16) : null;
}
