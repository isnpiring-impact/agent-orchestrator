"use client";
import { useId, useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import Graph from "./Graph";

export default function Network({ agents, tasks, links, reload }: { agents: Agent[]; tasks: Task[]; links: Link[]; reload: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState("");
  const id = useId();

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const r = await fetch("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from_agent: from, to_agent: to }) });
      if (!r.ok) return setErr((await r.json().catch(() => ({}))).error ?? "Could not add the link");
      setFrom(""); setTo("");
      reload();
    } catch {
      setErr("Network error. Try again.");
    }
  }
  async function remove(lid: string) {
    setErr("");
    const r = await fetch("/api/links?id=" + encodeURIComponent(lid), { method: "DELETE" }).catch(() => null);
    if (!r?.ok) setErr("Could not remove the link");
    reload();
  }

  return (
    <>
      <div className="stage"><Graph agents={agents} tasks={tasks} links={links} /></div>
      <ul className="legend" aria-label="Legend">
        <li><i className="k" aria-hidden="true" />Link</li>
        <li><i className="o" aria-hidden="true" />Handoff (tasks one agent gave another)</li>
        <li><i className="g" aria-hidden="true" />Working</li>
        <li className="muted">Drag to arrange, or focus a card and use arrow keys.</li>
      </ul>

      <div className="links">
        <h3 id={id + "h"}>Links</h3>
        <p className="muted">A link says this agent hands work to that one.</p>
        {links.length > 0 && (
          <ul className="linklist" aria-labelledby={id + "h"}>
            {links.map((l) => (
              <li key={l.id}>
                <span><b>{l.from_agent}</b> <span aria-label="hands work to">→</span> <b>{l.to_agent}</b></span>
                <button className="x" onClick={() => remove(l.id)} aria-label={`Remove link from ${l.from_agent} to ${l.to_agent}`}>×</button>
              </li>
            ))}
          </ul>
        )}
        <form className="linkform" onSubmit={connect} aria-label="Add a link">
          <label className="sr" htmlFor={id + "f"}>From agent</label>
          <select id={id + "f"} value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">From…</option>
            {agents.map((a) => <option key={a.name}>{a.name}</option>)}
          </select>
          <span className="arrow" aria-hidden="true">→</span>
          <label className="sr" htmlFor={id + "t"}>To agent</label>
          <select id={id + "t"} value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">To…</option>
            {agents.filter((a) => a.name !== from).map((a) => <option key={a.name}>{a.name}</option>)}
          </select>
          <button className="btn small" disabled={!from || !to || from === to}>Add link</button>
        </form>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </>
  );
}
