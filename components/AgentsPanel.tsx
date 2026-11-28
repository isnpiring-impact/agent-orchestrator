"use client";
import { useId, useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import { checkinInfo, lc } from "@/lib/ui";
import { syncPrompt } from "@/lib/prompts";
import Network from "./Network";
import CopyStatus from "./dash/CopyStatus";
import { useCopy } from "./dash/useCopy";

async function saveAgent(a: { name: string; role: string; instructions: string }): Promise<string> {
  try {
    const r = await fetch("/api/agents", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) });
    return r.ok ? "" : (await r.json().catch(() => ({}))).error ?? "Could not save";
  } catch {
    return "Network error. Try again.";
  }
}

function AgentRow({ agent, tasks, reload }: { agent: Agent; tasks: Task[]; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState(agent.role);
  const [instructions, setInstructions] = useState(agent.instructions);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const id = useId();

  const k = lc(agent.name);
  const seen = checkinInfo(agent.last_seen_at);
  const working = tasks.some((t) => t.status === "claimed" && lc(t.claimed_by) === k);
  const openN = tasks.filter((t) => t.status === "open" && lc(t.assigned_to) === k).length;
  const doneN = tasks.filter((t) => t.status === "done" && lc(t.claimed_by) === k).length;

  function toggle() {
    if (!editing) { setRole(agent.role); setInstructions(agent.instructions); setMsg(""); setErr(""); }
    setEditing(!editing);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const er = await saveAgent({ name: agent.name, role, instructions });
    setBusy(false);
    setErr(er);
    if (!er) { setMsg("Saved. It sees this on its next check-in."); reload(); }
  }

  return (
    <li className={"agent" + (editing ? " editing" : "")}>
      <div className="arow">
        <span className={"state" + (working ? " on" : "")} aria-hidden="true" />
        <div className="an">
          <b>{agent.name}</b>
          <span>{agent.role || "No role yet"}</span>
        </div>
        <p className="acounts">
          <span className={working ? "hot" : ""}>{working ? "working" : "idle"}</span>
          <span className={seen.stale ? "stale" : ""} title={seen.stale ? "No check-in for over a day" : undefined}>{seen.text}</span>
          <span>{openN} open</span>
          <span>{doneN} done</span>
        </p>
        <button className="btn small" aria-expanded={editing} aria-controls={id + "f"} onClick={toggle} aria-label={`${editing ? "Close editor for" : "Edit"} ${agent.name}`}>
          {editing ? "Close" : "Edit"}
        </button>
      </div>
      {editing && (
        <form className="aedit" id={id + "f"} onSubmit={save}>
          <label htmlFor={id + "r"}>Role</label>
          <input id={id + "r"} value={role} onChange={(e) => { setRole(e.target.value); setMsg(""); }} placeholder="Builder, Reviewer, Researcher…" />
          <label htmlFor={id + "i"}>Standing instructions</label>
          <textarea id={id + "i"} value={instructions} onChange={(e) => { setInstructions(e.target.value); setMsg(""); }} placeholder="What this agent should always do when it checks in." />
          <div className="actions">
            <button className="btn primary small" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            <span className="ok" aria-live="polite">{msg}</span>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </form>
      )}
    </li>
  );
}

function AddAgent({ agents, reload, start }: { agents: Agent[]; reload: () => void; start: boolean }) {
  const [open, setOpen] = useState(start);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const id = useId();
  const taken = agents.some((a) => lc(a.name) === lc(name.trim()));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const er = await saveAgent({ name: name.trim(), role, instructions });
    setBusy(false);
    setErr(er);
    if (!er) {
      setMsg(`Added ${name.trim()}.`);
      setName(""); setRole(""); setInstructions("");
      reload();
    }
  }

  return (
    <div className="addagent">
      <button className="linkbtn" aria-expanded={open} aria-controls={id + "f"} onClick={() => setOpen(!open)}>
        {open ? "Cancel adding" : "+ Add agent"}
      </button>
      <span className="ok" aria-live="polite">{msg}</span>
      {open && (
        <form className="aedit" id={id + "f"} onSubmit={add}>
          <p className="muted">Agents also appear on their own the first time an AI checks in.</p>
          <div className="two">
            <div>
              <label htmlFor={id + "n"}>Name</label>
              <input id={id + "n"} value={name} onChange={(e) => { setName(e.target.value); setMsg(""); }} placeholder="e.g. Gemini" required maxLength={60} />
            </div>
            <div>
              <label htmlFor={id + "r"}>Role <span className="opt">optional</span></label>
              <input id={id + "r"} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Reviewer" />
            </div>
          </div>
          <label htmlFor={id + "i"}>Standing instructions <span className="opt">optional</span></label>
          <textarea id={id + "i"} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="What this agent should always do when it checks in." />
          <div className="actions">
            <button className="btn primary small" disabled={busy || !name.trim() || taken}>{busy ? "Adding…" : "Add agent"}</button>
            {taken && <span className="muted">An agent with that name already exists.</span>}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </form>
      )}
    </div>
  );
}

export default function AgentsPanel({ agents, tasks, links, reload, startAdding, origin, keyValue }: { agents: Agent[]; tasks: Task[]; links: Link[]; reload: () => void; startAdding: boolean; origin: string; keyValue: string }) {
  const { copied, failed, copy, status } = useCopy();
  return (
    <>
      <section className="sec" aria-labelledby="ag-h">
        <div className="sechead">
          <h2 id="ag-h">Agents</h2>
          <p className="muted">Each agent reads its role and instructions every time it checks in.</p>
        </div>
        <div className="syncbar">
          <div>
            <b>Daily sync</b>
            <p className="muted">Paste the same prompt into each AI. Each one checks in now, then once a day. Its last check-in shows below.</p>
          </div>
          <button className="btn primary small" disabled={!keyValue || !origin} onClick={() => copy("sync", syncPrompt(origin, keyValue))}>
            {copied === "sync" ? "Copied" : "Copy sync prompt"}
          </button>
        </div>
        <CopyStatus status={status} failed={failed} />
        {agents.length === 0 ? (
          <p className="empty">No agents yet. Connect an AI, or add one by hand.</p>
        ) : (
          <ul className="agents">
            {agents.map((a) => <AgentRow key={a.name} agent={a} tasks={tasks} reload={reload} />)}
          </ul>
        )}
        <AddAgent agents={agents} reload={reload} start={startAdding} />
      </section>

      <section className="sec" aria-labelledby="map-h">
        <div className="sechead">
          <h2 id="map-h">How work flows</h2>
        </div>
        {agents.length < 2 ? (
          <p className="empty">Once you have two or more agents, a map of who hands work to whom shows up here.</p>
        ) : (
          <Network agents={agents} tasks={tasks} links={links} reload={reload} />
        )}
      </section>
    </>
  );
}
