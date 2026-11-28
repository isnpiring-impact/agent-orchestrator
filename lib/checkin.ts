import { ensureAgent, listAgents, listTasks, takeFinishedDelegations, touchAgent } from "./db";

// Everything an agent needs when it checks in: its job, its queue, results it was waiting on,
// and who else is on the team so it knows who it can hand work to.
export async function buildCheckin(uid: string, rawName: string) {
  const me = await ensureAgent(uid, rawName);
  await touchAgent(uid, me.name); // so the dashboard can show when each agent last checked in
  const lc = me.name.toLowerCase();
  const [open, claimed, agents, finished] = await Promise.all([
    listTasks(uid, { status: "open" }),
    listTasks(uid, { status: "claimed" }),
    listAgents(uid),
    takeFinishedDelegations(uid, me.name),
  ]);
  const todo = open.filter((t) => !t.assigned_to || t.assigned_to.toLowerCase() === lc);
  const mine = claimed.filter((t) => t.claimed_by?.toLowerCase() === lc);
  const busy = new Set(claimed.map((t) => t.claimed_by?.toLowerCase()));
  const team = agents
    .filter((a) => a.name.toLowerCase() !== lc)
    .map((a) => ({
      name: a.name,
      role: a.role,
      open_tasks: open.filter((t) => t.assigned_to?.toLowerCase() === a.name.toLowerCase()).length,
      working: busy.has(a.name.toLowerCase()),
    }));

  const next: string[] = [];
  if (finished.length) next.push(`${finished.length} task(s) you handed off are finished. Read their results below and tell the user.`);
  if (mine.length) next.push(`You have ${mine.length} task(s) in progress. Finish them with post_result.`);
  if (todo.length) next.push(`${todo.length} open task(s) are waiting for you. claim_task, do the work, then post_result.`);
  if (!next.length) next.push("Nothing for you right now. Tell the user you are checked in and idle.");

  return {
    agent: me.name,
    role: me.role,
    instructions: me.instructions,
    next_steps: next,
    to_do: todo,
    in_progress: mine,
    finished_handoffs: finished,
    team,
  };
}
