import { COOKIE, passwordOk, sessionValue } from "@/lib/auth";
import { bad, readJson, str } from "@/lib/api";

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!passwordOk(str(body.password))) return bad("Wrong password", 401);
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", `${COOKIE}=${sessionValue()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return res;
}
