import { claimTask } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const POST = guard(async (req, user) => {
  const b = await readJson(req);
  const id = str(b.task_id), agent = str(b.agent);
  if (!id || !agent) return bad("task_id and agent are required");
  const r = await claimTask(user.id, id, agent);
  return r.error ? bad(r.error, 409) : Response.json(r);
});
