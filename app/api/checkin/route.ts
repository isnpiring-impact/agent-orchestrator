import { buildCheckin } from "@/lib/checkin";
import { bad, guard } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async (req, user) => {
  const name = new URL(req.url).searchParams.get("agent")?.trim();
  if (!name) return bad("agent query param is required, e.g. /api/checkin?agent=Codex");
  return Response.json(await buildCheckin(user.id, name));
});
