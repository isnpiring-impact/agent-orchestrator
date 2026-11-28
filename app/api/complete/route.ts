import { completeTask } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const POST = guard(async (req, user) => {
  const b = await readJson(req);
  const id = str(b.task_id), agent = str(b.agent), result = str(b.result);
  if (!id || !agent || !result) return bad("task_id, agent and result are required");
  const r = await completeTask(user.id, id, agent, result);
  return r.error ? bad(r.error, 409) : Response.json(r);
});
