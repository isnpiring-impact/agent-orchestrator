import { admin as sb, storageMode } from "./admin";
import { isProd } from "./env";
import type { Agent, Link, NewTask, Task } from "./types";

// Every function takes the owner's user id: each person only ever sees their own data.
export { storageMode };
type Uid = string;
const now = () => new Date().toISOString();

// ---------- in-memory store (local dev only) ----------
type Mem = { agents: Agent[]; tasks: Task[]; links: Link[] };
const g = globalThis as unknown as { __ao?: Map<string, Mem> };
function mem(uid: Uid): Mem {
  if (isProd()) throw new Error("Supabase is not configured on the server.");
  g.__ao ??= new Map();
  if (!g.__ao.has(uid)) g.__ao.set(uid, { agents: [], tasks: [], links: [] });
  return g.__ao.get(uid)!;
}
function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function listAgents(uid: Uid): Promise<Agent[]> {
  if (!sb) return mem(uid).agents;
  const base = "name, role, instructions, color";
  const withSeen = await sb.from("agents").select(`${base}, last_seen_at`).eq("user_id", uid).order("name");
  if (!withSeen.error) return (withSeen.data ?? []) as Agent[];
  // Until the last_seen_at column exists (see supabase/schema.sql), read without it so nothing breaks.
  if (!/last_seen_at/.test(withSeen.error.message)) fail(withSeen.error);
  const plain = await sb.from("agents").select(base).eq("user_id", uid).order("name");
  fail(plain.error);
  return (plain.data ?? []) as Agent[];
}

export async function getAgent(uid: Uid, name: string): Promise<Agent | null> {
  return (await listAgents(uid)).find((a) => a.name.toLowerCase() === name.toLowerCase()) ?? null;
}

export async function upsertAgent(uid: Uid, a: Partial<Agent> & { name: string }): Promise<Agent> {
  const existing = await getAgent(uid, a.name);
  const next: Agent = {
    name: existing?.name ?? a.name,
    role: a.role ?? existing?.role ?? "",
    instructions: a.instructions ?? existing?.instructions ?? "",
    color: a.color ?? existing?.color ?? "#CC5500",
    last_seen_at: existing?.last_seen_at ?? null,
  };
  if (!sb) {
    const m = mem(uid);
    m.agents = [...m.agents.filter((x) => x.name !== next.name), next].sort((x, y) => x.name.localeCompare(y.name));
    return next;
  }
  const { error } = await sb.from("agents").upsert({ user_id: uid, name: next.name, role: next.role, instructions: next.instructions, color: next.color }, { onConflict: "user_id,name" });
  fail(error);
  return next;
}

// Remember when an agent last checked in. Best effort: a missing column or a failed write must never break a check-in.
export async function touchAgent(uid: Uid, name: string): Promise<void> {
  const at = now();
  if (!sb) {
    const a = mem(uid).agents.find((x) => x.name === name);
    if (a) a.last_seen_at = at;
    return;
  }
  try {
    await sb.from("agents").update({ last_seen_at: at }).eq("user_id", uid).eq("name", name);
  } catch {
    /* ignore */
  }
}

// Unknown agents register themselves on first check-in, so any AI can join without setup.
export async function ensureAgent(uid: Uid, raw: string): Promise<Agent> {
  const name = raw.replace(/[^\w .-]/g, "").trim().slice(0, 40);
  if (!name) throw new Error("Invalid agent name");
  return (await getAgent(uid, name)) ?? (await upsertAgent(uid, { name, role: "Agent", instructions: "Check in, claim tasks assigned to you, and post results." }));
}

export async function listTasks(uid: Uid, f: { status?: string; assigned_to?: string; created_by?: string } = {}): Promise<Task[]> {
  if (!sb) {
    return mem(uid)
      .tasks.filter((t) => (!f.status || t.status === f.status) && (!f.assigned_to || t.assigned_to?.toLowerCase() === f.assigned_to.toLowerCase()) && (!f.created_by || t.created_by.toLowerCase() === f.created_by.toLowerCase()))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  let q = sb.from("tasks").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(200);
  if (f.status) q = q.eq("status", f.status);
  if (f.assigned_to) q = q.ilike("assigned_to", f.assigned_to);
  if (f.created_by) q = q.ilike("created_by", f.created_by);
  const { data, error } = await q;
  fail(error);
  return (data ?? []).map(({ user_id: _u, ...t }) => t) as Task[];
}

// Resolve an assignee to a known agent's exact name. Unknown names are rejected so work never
// sits assigned to a typo or to an AI that has not connected yet.
async function canonicalAssignee(uid: Uid, name?: string | null): Promise<string | null> {
  if (!name) return null;
  const agents = await listAgents(uid);
  const hit = agents.find((a) => a.name.toLowerCase() === name.trim().toLowerCase());
  if (!hit) {
    const known = agents.map((a) => a.name).join(", ") || "none yet";
    throw new Error(`Unknown agent "${name}". Agents on this hub: ${known}. An AI appears here after it connects and calls checkin once.`);
  }
  return hit.name;
}

export async function createTask(uid: Uid, n: NewTask): Promise<Task> {
  const assignee = await canonicalAssignee(uid, n.assigned_to);
  const t: Task = {
    id: crypto.randomUUID(),
    title: n.title.trim(),
    body: n.body?.trim() ?? "",
    assigned_to: assignee,
    created_by: n.created_by || "human",
    status: "open",
    claimed_by: null,
    result: null,
    repeat_minutes: n.repeat_minutes && n.repeat_minutes > 0 ? Math.floor(n.repeat_minutes) : null,
    reported: false,
    created_at: now(),
    updated_at: now(),
  };
  if (!sb) {
    mem(uid).tasks.push(t);
    return t;
  }
  const { error } = await sb.from("tasks").insert({ ...t, user_id: uid });
  fail(error);
  return t;
}

async function getTask(uid: Uid, id: string): Promise<Task | null> {
  if (!sb) return mem(uid).tasks.find((t) => t.id === id) ?? null;
  const { data, error } = await sb.from("tasks").select("*").eq("id", id).eq("user_id", uid).maybeSingle();
  fail(error);
  if (!data) return null;
  const { user_id: _u, ...t } = data;
  return t as Task;
}

async function patchTask(uid: Uid, id: string, patch: Partial<Task>, onlyIfStatus: Task["status"]): Promise<Task | null> {
  const p = { ...patch, updated_at: now() };
  if (!sb) {
    const t = mem(uid).tasks.find((x) => x.id === id);
    if (!t || t.status !== onlyIfStatus) return null;
    Object.assign(t, p);
    return t;
  }
  // The status filter makes claiming atomic: two agents cannot claim the same task.
  const { data, error } = await sb.from("tasks").update(p).eq("id", id).eq("user_id", uid).eq("status", onlyIfStatus).select().maybeSingle();
  fail(error);
  if (!data) return null;
  const { user_id: _u, ...t } = data;
  return t as Task;
}

export async function claimTask(uid: Uid, id: string, agent: string): Promise<{ task?: Task; error?: string }> {
  const t = await getTask(uid, id);
  if (!t) return { error: "Task not found" };
  if (t.assigned_to && t.assigned_to.toLowerCase() !== agent.toLowerCase()) return { error: `Task is assigned to ${t.assigned_to}` };
  const u = await patchTask(uid, id, { status: "claimed", claimed_by: agent }, "open");
  return u ? { task: u } : { error: `Task is already ${t.status}` };
}

export async function completeTask(uid: Uid, id: string, agent: string, result: string): Promise<{ task?: Task; next?: Task; error?: string }> {
  const t = await getTask(uid, id);
  if (!t) return { error: "Task not found" };
  if (t.status === "done") return { error: "Task is already done" };
  if (t.status === "open" && t.assigned_to && t.assigned_to.toLowerCase() !== agent.toLowerCase()) return { error: `Task is assigned to ${t.assigned_to}` };
  if (t.status === "claimed" && t.claimed_by && t.claimed_by.toLowerCase() !== agent.toLowerCase()) return { error: `Task was claimed by ${t.claimed_by}` };
  const u = await patchTask(uid, id, { status: "done", result, claimed_by: t.claimed_by ?? agent }, t.status);
  if (!u) return { error: "Task changed while completing. Try again." };
  // Recurring: completing it creates a fresh open copy.
  const next = t.repeat_minutes
    ? await createTask(uid, { title: t.title, body: t.body, assigned_to: t.assigned_to, created_by: t.created_by, repeat_minutes: t.repeat_minutes })
    : undefined;
  return { task: u, next };
}

// Pass a task you hold (or one assigned to you) to another agent. It reopens for them with your note.
export async function handoffTask(uid: Uid, id: string, from: string, to: string, note: string): Promise<{ task?: Task; error?: string }> {
  const t = await getTask(uid, id);
  if (!t) return { error: "Task not found" };
  if (t.status === "done") return { error: "Task is already done" };
  const mine = t.status === "claimed" ? t.claimed_by?.toLowerCase() === from.toLowerCase() : t.assigned_to?.toLowerCase() === from.toLowerCase();
  if (!mine) return { error: t.status === "claimed" ? `Task was claimed by ${t.claimed_by}` : "You can only hand off a task you claimed or that is assigned to you" };
  const target = await canonicalAssignee(uid, to);
  if (!target) return { error: "to is required" };
  const body = `${t.body}${t.body ? "\n\n" : ""}Handed off from ${from}${note ? `: ${note}` : "."}`;
  const u = await patchTask(uid, id, { status: "open", assigned_to: target, claimed_by: null, body }, t.status);
  return u ? { task: u } : { error: "Task changed while handing off. Try again." };
}

// Finished tasks this agent created, delivered once so a delegator always gets the result back.
export async function takeFinishedDelegations(uid: Uid, agent: string): Promise<Task[]> {
  const done = (await listTasks(uid, { status: "done", created_by: agent })).filter((t) => !t.reported);
  for (const t of done) {
    if (!sb) { const m = mem(uid).tasks.find((x) => x.id === t.id); if (m) m.reported = true; }
    else await sb.from("tasks").update({ reported: true }).eq("id", t.id).eq("user_id", uid);
  }
  return done;
}

export async function listLinks(uid: Uid): Promise<Link[]> {
  if (!sb) return mem(uid).links;
  const { data, error } = await sb.from("links").select("id, from_agent, to_agent").eq("user_id", uid);
  fail(error);
  return (data ?? []) as Link[];
}

export async function addLink(uid: Uid, from_agent: string, to_agent: string): Promise<Link> {
  const l: Link = { id: crypto.randomUUID(), from_agent, to_agent };
  if (!sb) {
    const m = mem(uid);
    const ex = m.links.find((x) => x.from_agent === from_agent && x.to_agent === to_agent);
    if (ex) return ex;
    m.links.push(l);
    return l;
  }
  const { error } = await sb.from("links").upsert({ ...l, user_id: uid }, { onConflict: "user_id,from_agent,to_agent", ignoreDuplicates: true });
  fail(error);
  return l;
}

export async function removeLink(uid: Uid, id: string): Promise<void> {
  if (!sb) {
    const m = mem(uid);
    m.links = m.links.filter((l) => l.id !== id);
    return;
  }
  const { error } = await sb.from("links").delete().eq("id", id).eq("user_id", uid);
  fail(error);
}
