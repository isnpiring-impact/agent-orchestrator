import { createTask, listTasks } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const tasks = await listTasks(user.id, { status: q.get("status") ?? undefined, assigned_to: q.get("assigned_to") ?? undefined, created_by: q.get("created_by") ?? undefined });
  return Response.json({ tasks });
});

export const POST = guard(async (req, user) => {
  const b = await readJson(req);
  const title = str(b.title);
  if (!title) return bad("title is required");
  try {
    const task = await createTask(user.id, { title, body: str(b.body), assigned_to: str(b.assigned_to) || null, created_by: str(b.created_by) || "human", repeat_minutes: Number(b.repeat_minutes) || null });
    return Response.json({ task }, { status: 201 });
  } catch (e) {
    return bad(e instanceof Error ? e.message : "Could not create task");
  }
});
