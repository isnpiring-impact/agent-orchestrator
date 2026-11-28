import { getAgent, listAgents, listTasks } from "@/lib/db";
import { bad, guard } from "@/lib/api";

export const dynamic = "force-dynamic";

// Agent check-in: standing instructions + tasks it can pick up (assigned to it or unassigned).
export const GET = guard(async (req) => {
  const name = new URL(req.url).searchParams.get("agent")?.trim();
  if (!name) return bad("agent query param is required, e.g. /api/checkin?agent=Codex");
  const agent = await getAgent(name);
  if (!agent) return bad(`Unknown agent "${name}". Known: ${(await listAgents()).map((a) => a.name).join(", ")}`, 404);
  const open = await listTasks({ status: "open" });
  const mine = open.filter((t) => !t.assigned_to || t.assigned_to.toLowerCase() === agent.name.toLowerCase());
  const claimed = (await listTasks({ status: "claimed" })).filter((t) => t.claimed_by?.toLowerCase() === agent.name.toLowerCase());
  return Response.json({ agent, instructions: agent.instructions, open_tasks: mine, in_progress: claimed });
});
