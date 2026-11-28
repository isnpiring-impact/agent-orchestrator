import { addLink, listLinks, removeLink } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async (_req, user) => Response.json({ links: await listLinks(user.id) }));

export const POST = guard(async (req, user) => {
  const b = await readJson(req);
  const from = str(b.from_agent), to = str(b.to_agent);
  if (!from || !to || from === to) return bad("from_agent and to_agent are required and must differ");
  return Response.json({ link: await addLink(user.id, from, to) }, { status: 201 });
});

export const DELETE = guard(async (req, user) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("id is required");
  await removeLink(user.id, id);
  return Response.json({ ok: true });
});
