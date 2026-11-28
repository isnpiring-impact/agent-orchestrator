import { listAgents, upsertAgent } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async () => Response.json({ agents: await listAgents() }));

// Create or update an agent profile (role + standing instructions).
export const PUT = guard(async (req) => {
  const b = await readJson(req);
  const name = str(b.name);
  if (!name) return bad("name is required");
  const agent = await upsertAgent({
    name,
    role: typeof b.role === "string" ? b.role.trim() : undefined,
    instructions: typeof b.instructions === "string" ? b.instructions : undefined,
    color: typeof b.color === "string" ? b.color : undefined,
  });
  return Response.json({ agent });
});
