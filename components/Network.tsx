"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";

const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <p className="muted" style={{ padding: 16 }}>Loading 3D view…</p> });

export default function Network({ agents, tasks, links, reload }: { agents: Agent[]; tasks: Task[]; links: Link[]; reload: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState("");

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const r = await fetch("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from_agent: from, to_agent: to }) });
    if (!r.ok) return setErr((await r.json()).error);
    reload();
  }
  async function remove(id: string) {
    await fetch("/api/links?id=" + id, { method: "DELETE" });
    reload();
  }

  return (
    <>
      <div className="stage"><Scene agents={agents} tasks={tasks} links={links} /></div>
      <div className="legend">
        <span><i />Workflow link</span>
        <span><i className="o" />Real handoff (task created by one agent for another)</span>
        <span>Glowing node = working on a task. Drag to rotate, scroll to zoom.</span>
      </div>
      <div className="grid2">
        <form className="card" onSubmit={connect}>
          <h2>Connect agents</h2>
          <p className="muted">A link says "this agent hands work to that agent".</p>
          <div className="row">
            <select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From">
              <option value="">From…</option>
              {agents.map((a) => <option key={a.name}>{a.name}</option>)}
            </select>
            <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="To">
              <option value="">To…</option>
              {agents.map((a) => <option key={a.name}>{a.name}</option>)}
            </select>
            <button className="btn primary" disabled={!from || !to || from === to}>Link</button>
          </div>
          {err && <div className="err">{err}</div>}
        </form>
        <div className="card">
          <h2>Links</h2>
          {links.length === 0 && <p className="muted">No links yet.</p>}
          {links.map((l) => (
            <div key={l.id} className="linkrow">
              <span><b>{l.from_agent}</b> → <b>{l.to_agent}</b></span>
              <button className="x" onClick={() => remove(l.id)} aria-label="Remove link">×</button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
