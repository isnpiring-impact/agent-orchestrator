import { rotateKey } from "@/lib/keys";
import { sessionUser } from "@/lib/auth";

// Issue a new personal key. The old key stops working immediately.
export async function POST() {
  const user = await sessionUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  try {
    const { key, key_prefix } = await rotateKey(user.id);
    return Response.json({ key, key_prefix }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
