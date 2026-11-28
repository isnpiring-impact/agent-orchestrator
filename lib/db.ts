import { createClient } from "@supabase/supabase-js";
import type { Agent, Link, NewTask, Task } from "./types";

// One storage interface. Supabase when configured, in-memory otherwise (dev only).
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
export const storageMode = sb ? "supabase" : "memory";

const now = () => new Date().toISOString();

// ---------- in-memory store ----------
type Mem = { agents: Agent[]; tasks: Task[]; links: Link[] };
const g = globalThis as unknown as { __ao?: Mem };
function mem(): Mem {
  if (!g.__ao) {
    g.__ao = {
      agents: [
        { name: "Claude", role: "Builder", instructions: "Build what the task asks for. Post the finished result back.", color: "#CC5500" },
        { name: "Codex", role: "Coder", instructions: "Write clean code or short text. Keep results small and exact.", color: "#111111" },
        { name: "Muse", role: "Coordinator", instructions: "Break big tasks into smaller ones and assign them to the right agent.", color: "#8A5A2B" },
      ],
      tasks: [],
      links: [{ id: "l1", from_agent: "Muse", to_agent: "Claude" }, { id: "l2", from_agent: "Muse", to_agent: "Codex" }],
    };
  }
  return g.__ao;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function listAgents(): Promise<Agent[]> {
  if (!sb) return mem().agents;
  const { data, error } = await sb.from("agents").select("*").order("name");
  fail(error);
  return (data ?? []) as Agent[];
}

export async function getAgent(name: string): Promise<Agent | null> {
  return (await listAgents()).find((a) => a.name.toLowerCase() === name.toLowerCase()) ?? null;
}

export async function upsertAgent(a: Partial<Agent> & { name: string }): Promise<Agent> {
  const existing = await getAgent(a.name);
  const next: Agent = {
    name: existing?.name ?? a.name,
    role: a.role ?? existing?.role ?? "",
    instructions: a.instructions ?? existing?.instructions ?? "",
    color: a.color ?? existing?.color ?? "#CC5500",
  };
  if (!sb) {
    const m = mem();
    m.agents = [...m.agents.filter((x) => x.name !== next.name), next].sort((x, y) => x.name.localeCompare(y.name));
    return next;
  }
  const { error } = await sb.from("agents").upsert(next);
  fail(error);
  return next;
}

// Unknown agents register themselves on first check-in, so any AI can join without setup.
export async function ensureAgent(raw: string): Promise<Agent> {
  const name = raw.replace(/[^\w .-]/g, "").trim().slice(0, 40);
  if (!name) throw new Error("Invalid agent name");
  return (await getAgent(name)) ?? (await upsertAgent({ name, role: "Agent", instructions: "Check in, claim tasks assigned to you, and post results." }));
}

export async function listTasks(f: { status?: string; assigned_to?: string } = {}): Promise<Task[]> {
  if (!sb) {
    return mem()
      .tasks.filter((t) => (!f.status || t.status === f.status) && (!f.assigned_to || t.assigned_to?.toLowerCase() === f.assigned_to.toLowerCase()))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  let q = sb.from("tasks").select("*").order("created_at", { ascending: false }).limit(200);
  if (f.status) q = q.eq("status", f.status);
  if (f.assigned_to) q = q.ilike("assigned_to", f.assigned_to);
  const { data, error } = await q;
  fail(error);
  return (data ?? []) as Task[];
}

export async function createTask(n: NewTask): Promise<Task> {
  const t: Task = {
    id: crypto.randomUUID(),
    title: n.title.trim(),
    body: n.body?.trim() ?? "",
    assigned_to: n.assigned_to || null,
    created_by: n.created_by || "human",
    status: "open",
    claimed_by: null,
    result: null,
    repeat_minutes: n.repeat_minutes && n.repeat_minutes > 0 ? Math.floor(n.repeat_minutes) : null,
    created_at: now(),
    updated_at: now(),
  };
  if (!sb) {
    mem().tasks.push(t);
    return t;
  }
  const { error } = await sb.from("tasks").insert(t);
  fail(error);
  return t;
}

async function getTask(id: string): Promise<Task | null> {
  if (!sb) return mem().tasks.find((t) => t.id === id) ?? null;
  const { data, error } = await sb.from("tasks").select("*").eq("id", id).maybeSingle();
  fail(error);
  return (data as Task) ?? null;
}

async function patchTask(id: string, patch: Partial<Task>, onlyIfStatus: Task["status"]): Promise<Task | null> {
  const p = { ...patch, updated_at: now() };
  if (!sb) {
    const t = mem().tasks.find((x) => x.id === id);
    if (!t || t.status !== onlyIfStatus) return null;
    Object.assign(t, p);
    return t;
  }
  // The status filter makes claiming atomic: two agents cannot claim the same task.
  const { data, error } = await sb.from("tasks").update(p).eq("id", id).eq("status", onlyIfStatus).select().maybeSingle();
  fail(error);
  return (data as Task) ?? null;
}

export async function claimTask(id: string, agent: string): Promise<{ task?: Task; error?: string }> {
  const t = await getTask(id);
  if (!t) return { error: "Task not found" };
  if (t.assigned_to && t.assigned_to.toLowerCase() !== agent.toLowerCase()) return { error: `Task is assigned to ${t.assigned_to}` };
  const u = await patchTask(id, { status: "claimed", claimed_by: agent }, "open");
  return u ? { task: u } : { error: `Task is already ${t.status}` };
}

export async function completeTask(id: string, agent: string, result: string): Promise<{ task?: Task; next?: Task; error?: string }> {
  const t = await getTask(id);
  if (!t) return { error: "Task not found" };
  if (t.status === "done") return { error: "Task is already done" };
  if (t.status === "claimed" && t.claimed_by && t.claimed_by.toLowerCase() !== agent.toLowerCase()) return { error: `Task was claimed by ${t.claimed_by}` };
  const u = await patchTask(id, { status: "done", result, claimed_by: t.claimed_by ?? agent }, t.status);
  if (!u) return { error: "Task changed while completing. Try again." };
  // Recurring: completing it creates a fresh open copy.
  const next = t.repeat_minutes
    ? await createTask({ title: t.title, body: t.body, assigned_to: t.assigned_to, created_by: t.created_by, repeat_minutes: t.repeat_minutes })
    : undefined;
  return { task: u, next };
}

export async function listLinks(): Promise<Link[]> {
  if (!sb) return mem().links;
  const { data, error } = await sb.from("links").select("*");
  fail(error);
  return (data ?? []) as Link[];
}

export async function addLink(from_agent: string, to_agent: string): Promise<Link> {
  const l: Link = { id: crypto.randomUUID(), from_agent, to_agent };
  if (!sb) {
    const m = mem();
    const ex = m.links.find((x) => x.from_agent === from_agent && x.to_agent === to_agent);
    if (ex) return ex;
    m.links.push(l);
    return l;
  }
  const { error } = await sb.from("links").upsert(l, { onConflict: "from_agent,to_agent", ignoreDuplicates: true });
  fail(error);
  return l;
}

export async function removeLink(id: string): Promise<void> {
  if (!sb) {
    const m = mem();
    m.links = m.links.filter((l) => l.id !== id);
    return;
  }
  const { error } = await sb.from("links").delete().eq("id", id);
  fail(error);
}
