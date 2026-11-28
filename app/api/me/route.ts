import { ensureKey } from "@/lib/keys";
import { sessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Dashboard only (session cookie): the signed-in user's email and personal API key.
export async function GET() {
  const user = await sessionUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  try {
    const { key, key_prefix } = await ensureKey(user.id);
    return Response.json({ email: user.email, key, key_prefix }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
