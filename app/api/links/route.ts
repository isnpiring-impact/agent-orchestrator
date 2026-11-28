import { addLink, listLinks, removeLink } from "@/lib/db";
import { bad, guard, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = guard(async () => Response.json({ links: await listLinks() }));

export const POST = guard(async (req) => {
  const b = await readJson(req);
  const from = str(b.from_agent), to = str(b.to_agent);
  if (!from || !to || from === to) return bad("from_agent and to_agent are required and must differ");
  return Response.json({ link: await addLink(from, to) }, { status: 201 });
});

export const DELETE = guard(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("id is required");
  await removeLink(id);
  return Response.json({ ok: true });
});
