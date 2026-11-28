import { createHash, timingSafeEqual } from "node:crypto";

const sha = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

export const COOKIE = "ao_session";
export const sessionValue = () => sha("ao:" + (process.env.DASHBOARD_PASSWORD ?? "")).toString("hex");

// No keys configured is only allowed outside production, so local dev just works.
const open = () => process.env.NODE_ENV !== "production";

export function passwordOk(p: string): boolean {
  const want = process.env.DASHBOARD_PASSWORD;
  return want ? same(p, want) : open();
}

export function isAuthed(req: Request): boolean {
  const key = process.env.AGENT_API_KEY;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (key && bearer && same(bearer, key)) return true;
  const cookie = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (process.env.DASHBOARD_PASSWORD && cookie && cookie === sessionValue()) return true;
  return !key && !process.env.DASHBOARD_PASSWORD && open();
}

export const unauthorized = () => Response.json({ error: "Unauthorized. Send Authorization: Bearer <AGENT_API_KEY>." }, { status: 401 });
