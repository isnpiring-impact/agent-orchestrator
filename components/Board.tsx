"use client";
import { useId, useState } from "react";
import type { Agent, Status, Task } from "@/lib/types";
import { ago } from "@/lib/ui";

const COLS: [Status, string, string][] = [
  ["open", "Open", "No open tasks"],
  ["claimed", "Claimed", "Nothing in progress"],
  ["done", "Done", "Nothing finished yet"],
];
const PAGE = 8;

export default function Board({ agents, tasks, reload, onConnect }: { agents: Agent[]; tasks: Task[]; reload: () => void; onConnect: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [to, setTo] = useState("");
  const [repeat, setRepeat] = useState("");
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState<Set<Status>>(new Set());
  const id = useId();

  const flip = <T,>(set: React.Dispatch<React.SetStateAction<Set<T>>>, v: T) =>
    set((s) => {
      const n = new Set(s);
      if (!n.delete(v)) n.add(v);
      return n;
    });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setOk("");
    try {
      const r = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, assigned_to: to || null, repeat_minutes: Number(repeat) || null }),
      });
      if (!r.ok) return setErr((await r.json().catch(() => ({}))).error ?? "Could not create the task");
      setOk(`Added${to ? ` for ${to}` : ""}.`);
      setTitle(""); setBody(""); setRepeat("");
      reload();
    } catch {
      setErr("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const now = Date.now();
  const stamp = (t: Task) => (t.status === "open" ? t.created_at : t.updated_at);

  return (
    <>
      <form className="newtask" onSubmit={create} aria-label="New task">
        <div className="ntrow">
          <label className="sr" htmlFor={id + "t"}>Task</label>
          <input id={id + "t"} className="nttitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" required maxLength={300} />
          <label className="sr" htmlFor={id + "a"}>Assign to</label>
          <select id={id + "a"} className="ntto" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">Any agent</option>
            {agents.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
          </select>
          <button className="btn primary" disabled={busy || !title.trim()}>{busy ? "Adding…" : "Add"}</button>
        </div>
        <div className="ntfoot">
          <button type="button" className="linkbtn" aria-expanded={more} aria-controls={id + "more"} onClick={() => setMore(!more)}>
            {more ? "Fewer options" : "More options"}
          </button>
          <span className="ok" aria-live="polite">{ok}</span>
        </div>
        {more && (
          <div className="ntmore" id={id + "more"}>
            <div>
              <label htmlFor={id + "b"}>Details <span className="opt">optional</span></label>
              <textarea id={id + "b"} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Context, constraints, the format you want back" />
            </div>
            <div>
              <label htmlFor={id + "r"}>Repeat every <span className="opt">minutes, optional</span></label>
              <input id={id + "r"} type="number" min="1" inputMode="numeric" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="No repeat" />
            </div>
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </form>

      {agents.length === 0 && (
        <p className="hintbar">
          No agent is connected yet, so nothing will claim these tasks. <button className="linkbtn" onClick={onConnect}>Connect an AI</button>
        </p>
      )}

      <div className="board">
        {COLS.map(([status, label, empty]) => {
          const all = tasks.filter((t) => t.status === status).sort((a, b) => stamp(b).localeCompare(stamp(a)));
          const list = showAll.has(status) ? all : all.slice(0, PAGE);
          return (
            <section key={status} className={"col " + status} aria-labelledby={id + status}>
              <h2 id={id + status}>
                <i className="dot" aria-hidden="true" />
                {label}
                <span className="count" aria-label={`${all.length} tasks`}>{all.length}</span>
              </h2>
              {all.length === 0 && <p className="empty">{empty}</p>}
              <ul className="tasks">
                {list.map((t) => {
                  const open = expanded.has(t.id);
                  const s = stamp(t);
                  return (
                    <li key={t.id} className={"task " + status}>
                      <button className="taskhead" aria-expanded={open} aria-controls={"td-" + t.id} onClick={() => flip(setExpanded, t.id)}>
                        <span className="tt">{t.title}</span>
                        <span className="chev" aria-hidden="true">{open ? "−" : "+"}</span>
                      </button>
                      <p className="meta">
                        <span>{t.assigned_to ? `for ${t.assigned_to}` : "anyone"}</span>
                        {t.claimed_by && status !== "open" && <span>{status === "done" ? "done by" : "claimed by"} <b>{t.claimed_by}</b></span>}
                        {t.repeat_minutes ? <span title={`Repeats every ${t.repeat_minutes} minutes`}>every {t.repeat_minutes}m</span> : null}
                        <time dateTime={s} title={new Date(s).toLocaleString()}>{ago(s, now)}</time>
                      </p>
                      {status === "done" && t.result && !open && <p className="preview">{t.result}</p>}
                      {open && (
                        <div id={"td-" + t.id} className="details">
                          <p className="muted">From {t.created_by || "you"}, created {ago(t.created_at, now)}</p>
                          {t.body && <div className="block"><span className="rl">Details</span>{t.body}</div>}
                          {t.result ? (
                            <div className="block result"><span className="rl">Result</span>{t.result}</div>
                          ) : (
                            <p className="muted">{status === "claimed" ? `${t.claimed_by ?? "An agent"} is working on it.` : "No result yet."}</p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {all.length > PAGE && (
                <button className="linkbtn more" onClick={() => flip(setShowAll, status)}>
                  {showAll.has(status) ? "Show fewer" : `Show all ${all.length}`}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
