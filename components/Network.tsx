"use client";
import { useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import Graph from "./Graph";

export default function Network({ agents, tasks, links, reload }: { agents: Agent[]; tasks: Task[]; links: Link[]; reload: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState("");

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const r = await fetch("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from_agent: from, to_agent: to }) });
      if (!r.ok) return setErr((await r.json().catch(() => ({}))).error ?? "Could not link");
      setFrom(""); setTo("");
      reload();
    } catch {
      setErr("Network error. Try again.");
    }
  }
  async function remove(id: string) {
    await fetch("/api/links?id=" + encodeURIComponent(id), { method: "DELETE" }).catch(() => null);
    reload();
  }

  return (
    <>
      <div className="stage"><Graph agents={agents} tasks={tasks} links={links} /></div>
      <ul className="legend" aria-label="Legend">
        <li><i className="k" aria-hidden="true" />Workflow link</li>
        <li><i className="o" aria-hidden="true" />Real handoff: a task one agent created for another (number = tasks)</li>
        <li><i className="g" aria-hidden="true" />Glowing card: working on a task</li>
        <li className="muted">Drag cards to arrange. Focus a card and use arrow keys to move it.</li>
      </ul>
      <div className="grid2">
        <form className="card" onSubmit={connect} aria-labelledby="link-h">
          <h2 id="link-h">Connect agents</h2>
          <p className="muted">A link says &ldquo;this agent hands work to that agent&rdquo;.</p>
          <div className="row">
            <select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From agent">
              <option value="">From…</option>
              {agents.map((a) => <option key={a.name}>{a.name}</option>)}
            </select>
            <span className="arrow" aria-hidden="true">→</span>
            <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="To agent">
              <option value="">To…</option>
              {agents.filter((a) => a.name !== from).map((a) => <option key={a.name}>{a.name}</option>)}
            </select>
            <button className="btn primary" disabled={!from || !to || from === to}>Link</button>
          </div>
          {err && <div className="err" role="alert">{err}</div>}
        </form>
        <section className="card" aria-labelledby="links-h">
          <h2 id="links-h">Links</h2>
          {links.length === 0 && <div className="empty"><b>No links yet.</b><p className="muted">Pick two agents on the left to draw one.</p></div>}
          <ul className="links">
            {links.map((l) => (
              <li key={l.id} className="linkrow">
                <span><b>{l.from_agent}</b> <span aria-label="hands work to">→</span> <b>{l.to_agent}</b></span>
                <button className="x" onClick={() => remove(l.id)} aria-label={`Remove link ${l.from_agent} to ${l.to_agent}`}>×</button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
