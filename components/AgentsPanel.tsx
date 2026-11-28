"use client";
import { useEffect, useState } from "react";
import type { Agent } from "@/lib/types";

export default function AgentsPanel({ agents, reload }: { agents: Agent[]; reload: () => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [msg, setMsg] = useState("");

  // Select an agent to edit; empty name means "new agent".
  function pick(n: string) {
    const a = agents.find((x) => x.name === n);
    setName(a?.name ?? "");
    setRole(a?.role ?? "");
    setInstructions(a?.instructions ?? "");
    setMsg("");
  }
  useEffect(() => { if (!name && agents[0]) pick(agents[0].name); /* eslint-disable-next-line */ }, [agents.length]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/agents", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, role, instructions }) });
    setMsg(r.ok ? "Saved. The agent sees this on its next check-in." : (await r.json()).error);
    if (r.ok) reload();
  }

  return (
    <div className="grid2">
      <form className="card" onSubmit={save}>
        <h2>Role and standing instructions</h2>
        <label htmlFor="ag">Agent</label>
        <select id="ag" value={agents.some((a) => a.name === name) ? name : ""} onChange={(e) => pick(e.target.value)}>
          <option value="">New agent…</option>
          {agents.map((a) => <option key={a.name}>{a.name}</option>)}
        </select>
        <label htmlFor="n">Name</label>
        <input id="n" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Gemini" />
        <label htmlFor="ro">Role</label>
        <input id="ro" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Builder, Reviewer, Researcher…" />
        <label htmlFor="in">Standing instructions</label>
        <textarea id="in" value={instructions} onChange={(e) => setInstructions(e.target.value)} style={{ minHeight: 140 }} />
        <p><button className="btn primary" disabled={!name.trim()}>Save agent</button></p>
        {msg && <p className="muted">{msg}</p>}
      </form>
      <div className="card">
        <h2>How roles work</h2>
        <p className="muted">Each agent reads its role and instructions every time it checks in. Change them here and the next check-in picks them up.</p>
        {agents.map((a) => (
          <div key={a.name} className="task" onClick={() => pick(a.name)}>
            <b>{a.name}</b>
            <div className="meta"><span className="pill or">{a.role || "No role"}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
