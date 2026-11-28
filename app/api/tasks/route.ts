import { createTask, listTasks } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async (req) => {
  const u = new URL(req.url);
  const tasks = await listTasks({ status: u.searchParams.get("status") ?? undefined, assigned_to: u.searchParams.get("assigned_to") ?? undefined });
  return Response.json({ tasks });
});

export const POST = guard(async (req) => {
  const b = await readJson(req);
  const title = str(b.title);
  if (!title) return bad("title is required");
  const task = await createTask({
    title,
    body: str(b.body),
    assigned_to: str(b.assigned_to) || null,
    created_by: str(b.created_by) || "human",
    repeat_minutes: Number(b.repeat_minutes) || null,
  });
  return Response.json({ task }, { status: 201 });
});
