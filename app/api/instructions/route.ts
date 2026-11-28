import { getAgent } from "@/lib/db";
import { bad, guard } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async (req, user) => {
  const name = new URL(req.url).searchParams.get("agent")?.trim();
  if (!name) return bad("agent query param is required");
  const a = await getAgent(user.id, name);
  return a ? Response.json({ agent: a.name, role: a.role, instructions: a.instructions }) : bad("Unknown agent. Call /api/checkin first.", 404);
});
