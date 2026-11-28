"use client";
import { useEffect, useState } from "react";
import type { Agent, Task } from "@/lib/types";
import { lc } from "@/lib/ui";

export default function AgentsPanel({ agents, tasks, reload }: { agents: Agent[]; tasks: Task[]; reload: () => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Select an agent to edit; empty name means "new agent".
  function pick(n: string) {
    const a = agents.find((x) => x.name === n);
    setName(a?.name ?? "");
    setRole(a?.role ?? "");
    setInstructions(a?.instructions ?? "");
    setMsg("");
    setErr("");
  }
  useEffect(() => { if (!name && agents[0]) pick(agents[0].name); /* eslint-disable-next-line */ }, [agents.length]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await fetch("/api/agents", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, role, instructions }) });
      if (r.ok) {
        setMsg("Saved. The agent sees this on its next check-in.");
        reload();
      } else setErr((await r.json().catch(() => ({}))).error ?? "Could not save");
    } catch {
      setErr("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const isNew = !agents.some((a) => a.name === name);

  return (
    <div className="grid2">
      <form className="card" onSubmit={save} aria-labelledby="role-h">
        <h2 id="role-h">{isNew ? "Add an agent" : `Edit ${name}`}</h2>
        <label htmlFor="ag">Agent</label>
        <select id="ag" value={isNew ? "" : name} onChange={(e) => pick(e.target.value)}>
          <option value="">New agent…</option>
          {agents.map((a) => <option key={a.name}>{a.name}</option>)}
        </select>
        <label htmlFor="n">Name</label>
        <input id="n" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Gemini" />
        <label htmlFor="ro">Role</label>
        <input id="ro" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Builder, Reviewer, Researcher…" />
        <label htmlFor="in">Standing instructions</label>
        <textarea id="in" value={instructions} onChange={(e) => setInstructions(e.target.value)} style={{ minHeight: 140 }} placeholder="What this agent should always do when it checks in." />
        <div className="actions">
          <button className="btn primary" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save agent"}</button>
          <span className="muted" aria-live="polite">{msg}</span>
        </div>
        {err && <div className="err" role="alert">{err}</div>}
      </form>
      <section className="card" aria-labelledby="roster-h">
        <h2 id="roster-h">Roster</h2>
        <p className="muted">Each agent reads its role and instructions every time it checks in. Change them here and the next check-in picks them up.</p>
        {agents.length === 0 && <div className="empty"><b>No agents yet.</b><p className="muted">Add one with the form. Agents also appear when they first check in.</p></div>}
        <ul className="roster">
          {agents.map((a) => {
            const busyN = tasks.filter((t) => t.status === "claimed" && lc(t.claimed_by) === lc(a.name)).length;
            const openN = tasks.filter((t) => t.status === "open" && lc(t.assigned_to) === lc(a.name)).length;
            const doneN = tasks.filter((t) => t.status === "done" && lc(t.claimed_by) === lc(a.name)).length;
            return (
              <li key={a.name}>
                <button className={"agentrow" + (a.name === name ? " sel" : "")} onClick={() => pick(a.name)} aria-pressed={a.name === name}>
                  <span className="swatch" style={{ background: a.color || "#CC5500" }} aria-hidden="true" />
                  <span className="an">
                    <b>{a.name}</b>
                    <span className="muted">{a.role || "No role"}</span>
                  </span>
                  <span className="meta">
                    {busyN > 0 && <span className="pill or">working</span>}
                    <span className="pill">{openN} open</span>
                    <span className="pill">{doneN} done</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
