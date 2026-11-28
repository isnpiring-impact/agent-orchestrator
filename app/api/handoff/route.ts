import { handoffTask } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const POST = guard(async (req, user) => {
  const b = await readJson(req);
  const id = str(b.task_id), from = str(b.agent), to = str(b.to);
  if (!id || !from || !to) return bad("task_id, agent and to are required");
  const r = await handoffTask(user.id, id, from, to, str(b.note));
  return r.error ? bad(r.error, 409) : Response.json(r);
});
