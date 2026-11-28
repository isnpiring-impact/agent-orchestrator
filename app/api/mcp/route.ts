import { claimTask, completeTask, createTask, getAgent, listAgents, listTasks } from "@/lib/db";
import { isAuthed, unauthorized } from "@/lib/auth";

// Minimal MCP server (Streamable HTTP, stateless, JSON replies).
export const dynamic = "force-dynamic";

const tools = [
  {
    name: "checkin",
    description: "Start here. Returns your standing instructions and the open tasks you can claim.",
    inputSchema: { type: "object", properties: { agent: { type: "string", description: "Your agent name, e.g. Claude, Codex, Muse" } }, required: ["agent"] },
  },
  {
    name: "list_tasks",
    description: "List tasks, optionally filtered by status (open, claimed, done) or assignee.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["open", "claimed", "done"] }, assigned_to: { type: "string" } } },
  },
  {
    name: "claim_task",
    description: "Claim an open task so no other agent takes it.",
    inputSchema: { type: "object", properties: { task_id: { type: "string" }, agent: { type: "string" } }, required: ["task_id", "agent"] },
  },
  {
    name: "post_result",
    description: "Finish a claimed task by posting the result. Recurring tasks reopen automatically.",
    inputSchema: { type: "object", properties: { task_id: { type: "string" }, agent: { type: "string" }, result: { type: "string" } }, required: ["task_id", "agent", "result"] },
  },
  {
    name: "create_task",
    description: "Create a task, optionally assigned to another agent (this is how one AI hands work to another).",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        body: { type: "string" },
        assigned_to: { type: "string", description: "Agent that should do it. Leave empty for any agent." },
        created_by: { type: "string", description: "Your agent name" },
        repeat_minutes: { type: "number", description: "Repeat every N minutes after completion" },
      },
      required: ["title"],
    },
  },
];

type Args = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function callTool(name: string, a: Args): Promise<unknown> {
  switch (name) {
    case "checkin": {
      const agent = await getAgent(s(a.agent));
      if (!agent) throw new Error(`Unknown agent. Known: ${(await listAgents()).map((x) => x.name).join(", ")}`);
      const open = (await listTasks({ status: "open" })).filter((t) => !t.assigned_to || t.assigned_to.toLowerCase() === agent.name.toLowerCase());
      return { agent: agent.name, role: agent.role, instructions: agent.instructions, open_tasks: open };
    }
    case "list_tasks":
      return { tasks: await listTasks({ status: s(a.status) || undefined, assigned_to: s(a.assigned_to) || undefined }) };
    case "claim_task": {
      const r = await claimTask(s(a.task_id), s(a.agent));
      if (r.error) throw new Error(r.error);
      return r;
    }
    case "post_result": {
      const r = await completeTask(s(a.task_id), s(a.agent), s(a.result));
      if (r.error) throw new Error(r.error);
      return r;
    }
    case "create_task": {
      if (!s(a.title)) throw new Error("title is required");
      return { task: await createTask({ title: s(a.title), body: s(a.body), assigned_to: s(a.assigned_to) || null, created_by: s(a.created_by) || "agent", repeat_minutes: Number(a.repeat_minutes) || null }) };
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: { name?: string; arguments?: Args } };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const err = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(m: Rpc) {
  if (m.id === undefined) return null; // notification
  switch (m.method) {
    case "initialize":
      return ok(m.id, { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "agent-orchestra", version: "0.1.0" } });
    case "ping":
      return ok(m.id, {});
    case "tools/list":
      return ok(m.id, { tools });
    case "tools/call":
      try {
        const out = await callTool(m.params?.name ?? "", m.params?.arguments ?? {});
        return ok(m.id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      } catch (e) {
        return ok(m.id, { isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : "Error" }] });
      }
    default:
      return err(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export async function POST(req: Request) {
  if (!isAuthed(req)) return unauthorized();
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return Response.json(err(null, -32700, "Parse error"), { status: 400 });
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(handle))).filter(Boolean);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await handle(body);
  return out ? Response.json(out) : new Response(null, { status: 202 });
}

export async function GET() {
  return new Response("This is an MCP endpoint. Send JSON-RPC over POST.", { status: 405, headers: { Allow: "POST" } });
}
