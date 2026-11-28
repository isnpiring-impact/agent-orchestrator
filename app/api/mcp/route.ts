import { claimTask, completeTask, createTask, handoffTask, listAgents, listTasks } from "@/lib/db";
import { buildCheckin } from "@/lib/checkin";
import { authUser, unauthorized } from "@/lib/auth";

// Minimal MCP server (Streamable HTTP, stateless, JSON replies). Every call is scoped to the key's owner.
export const dynamic = "force-dynamic";

const NAME = { type: "string", description: "Your own name, the same every time, e.g. Claude, ChatGPT, Codex" };

const tools = [
  {
    name: "checkin",
    description:
      "START HERE, and call it at the beginning of every conversation. Registers you on first use and returns: your role and standing instructions, " +
      "to_do (open tasks for you), in_progress (tasks you already claimed), finished_handoffs (results of tasks YOU handed to other agents, delivered once), " +
      "team (the other agents you can hand work to), and next_steps.",
    inputSchema: { type: "object", properties: { agent: NAME }, required: ["agent"] },
  },
  {
    name: "list_agents",
    description: "List every agent on the hub with its role. Use it to pick who to hand a task to.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_tasks",
    description: "List tasks, newest first. Filter by status (open, claimed, done), assigned_to, or created_by. Use created_by=<your name> to see results of tasks you delegated.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["open", "claimed", "done"] }, assigned_to: { type: "string" }, created_by: { type: "string" } } },
  },
  {
    name: "claim_task",
    description: "Claim an open task assigned to you (or unassigned) so no other agent takes it. Fails if someone else already did.",
    inputSchema: { type: "object", properties: { task_id: { type: "string" }, agent: NAME }, required: ["task_id", "agent"] },
  },
  {
    name: "post_result",
    description: "Finish a task you claimed by posting the actual deliverable (or exactly what blocked you). The agent that created the task is shown the result on its next checkin. Recurring tasks reopen automatically.",
    inputSchema: { type: "object", properties: { task_id: { type: "string" }, agent: NAME, result: { type: "string", description: "The finished work, concise" } }, required: ["task_id", "agent", "result"] },
  },
  {
    name: "create_task",
    description:
      "Delegate work. Set assigned_to to another agent's exact name from list_agents/team, and created_by to YOUR name so the result comes back to you. " +
      "Put all needed context in body: the other agent cannot see your conversation. Leave assigned_to empty for any agent.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short imperative title" },
        body: { type: "string", description: "Full context, inputs, and what a good result looks like" },
        assigned_to: { type: "string", description: "Exact agent name, or empty for any agent" },
        created_by: NAME,
        repeat_minutes: { type: "number", description: "Reopen every N minutes after it is completed" },
      },
      required: ["title", "created_by"],
    },
  },
  {
    name: "handoff_task",
    description: "Pass a task you claimed (or that is assigned to you) on to another agent, with a note. It reopens for them. Use it when another agent is better suited for the task or a later stage.",
    inputSchema: { type: "object", properties: { task_id: { type: "string" }, agent: NAME, to: { type: "string", description: "Exact name of the agent to hand it to" }, note: { type: "string", description: "What you did so far and what they should do" } }, required: ["task_id", "agent", "to"] },
  },
];

type Args = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function callTool(uid: string, name: string, a: Args): Promise<unknown> {
  switch (name) {
    case "checkin":
      return buildCheckin(uid, s(a.agent));
    case "list_agents":
      return { agents: (await listAgents(uid)).map(({ name, role }) => ({ name, role })) };
    case "list_tasks":
      return { tasks: await listTasks(uid, { status: s(a.status) || undefined, assigned_to: s(a.assigned_to) || undefined, created_by: s(a.created_by) || undefined }) };
    case "claim_task": {
      const r = await claimTask(uid, s(a.task_id), s(a.agent));
      if (r.error) throw new Error(r.error);
      return r;
    }
    case "post_result": {
      if (!s(a.result)) throw new Error("result is required");
      const r = await completeTask(uid, s(a.task_id), s(a.agent), s(a.result));
      if (r.error) throw new Error(r.error);
      return r;
    }
    case "create_task": {
      if (!s(a.title)) throw new Error("title is required");
      return { task: await createTask(uid, { title: s(a.title), body: s(a.body), assigned_to: s(a.assigned_to) || null, created_by: s(a.created_by) || "agent", repeat_minutes: Number(a.repeat_minutes) || null }) };
    }
    case "handoff_task": {
      const r = await handoffTask(uid, s(a.task_id), s(a.agent), s(a.to), s(a.note));
      if (r.error) throw new Error(r.error);
      return r;
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: { name?: string; arguments?: Args } };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const err = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(uid: string, m: Rpc) {
  if (m.id === undefined) return null; // notification
  switch (m.method) {
    case "initialize":
      return ok(m.id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "agent-orchestra", version: "0.2.0" },
        instructions: "Agent Orchestra: a shared task board for one person's AI agents. Call checkin with your own name first, then claim and finish your tasks, and use create_task or handoff_task to pass work to other agents.",
      });
    case "ping":
      return ok(m.id, {});
    case "tools/list":
      return ok(m.id, { tools });
    case "tools/call":
      try {
        const out = await callTool(uid, m.params?.name ?? "", m.params?.arguments ?? {});
        return ok(m.id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      } catch (e) {
        return ok(m.id, { isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : "Error" }] });
      }
    default:
      return err(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export async function POST(req: Request) {
  const user = await authUser(req);
  if (!user) return unauthorized(req);
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return Response.json(err(null, -32700, "Parse error"), { status: 400 });
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(user.id, m)))).filter(Boolean);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await handle(user.id, body);
  return out ? Response.json(out) : new Response(null, { status: 202 });
}

export async function GET() {
  return new Response("This is an MCP endpoint. Send JSON-RPC over POST with Authorization: Bearer <your key>.", { status: 405, headers: { Allow: "POST" } });
}
