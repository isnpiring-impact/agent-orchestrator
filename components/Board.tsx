"use client";
import { useState } from "react";
import type { Agent, Status, Task } from "@/lib/types";

const COLS: [Status, string][] = [["open", "Open"], ["claimed", "Claimed"], ["done", "Done"]];

export default function Board({ agents, tasks, reload }: { agents: Agent[]; tasks: Task[]; reload: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [to, setTo] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, assigned_to: to, repeat_minutes: Number(repeat) || null }),
    });
    setBusy(false);
    if (!r.ok) return setErr((await r.json()).error ?? "Could not create task");
    setTitle(""); setBody(""); setRepeat("");
    reload();
  }

  return (
    <>
      <form className="card" onSubmit={create}>
        <h2>New task</h2>
        <label htmlFor="t">What needs doing?</label>
        <input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Write a haiku about the Moon" />
        <label htmlFor="b">Details (optional)</label>
        <textarea id="b" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="row">
          <div>
            <label htmlFor="a">Assign to</label>
            <select id="a" value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Any agent</option>
              {agents.map((a) => <option key={a.name} value={a.name}>{a.name} ({a.role})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="r">Repeat every (minutes)</label>
            <input id="r" type="number" min="1" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="No repeat" />
          </div>
          <button className="btn primary" disabled={busy || !title.trim()} style={{ alignSelf: "flex-end" }}>Create task</button>
        </div>
        {err && <div className="err">{err}</div>}
      </form>

      <div className="board">
        {COLS.map(([status, label]) => {
          const list = tasks.filter((t) => t.status === status);
          return (
            <div key={status} className={"col " + status}>
              <h3>{label} <span className="count">{list.length}</span></h3>
              {list.length === 0 && <p className="muted">Nothing here.</p>}
              {list.map((t) => (
                <div key={t.id} className="task" onClick={() => setOpenId(openId === t.id ? null : t.id)}>
                  <b>{t.title}</b>
                  <div className="meta">
                    {t.assigned_to && <span className="pill or">{t.assigned_to}</span>}
                    {t.claimed_by && <span className="pill">claimed by {t.claimed_by}</span>}
                    {t.repeat_minutes && <span className="pill">every {t.repeat_minutes}m</span>}
                    <span className="pill">from {t.created_by}</span>
                  </div>
                  {openId === t.id && (
                    <>
                      {t.body && <div className="result">{t.body}</div>}
                      {t.result && <div className="result"><b>Result</b>{"\n"}{t.result}</div>}
                    </>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
