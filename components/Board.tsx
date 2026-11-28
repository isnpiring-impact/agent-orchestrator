"use client";
import { useState } from "react";
import type { Agent, Status, Task } from "@/lib/types";
import { activity, ago } from "@/lib/ui";

const COLS: [Status, string, string][] = [
  ["open", "Open", "Waiting for an agent to claim it."],
  ["claimed", "In progress", "An agent claimed it and is working."],
  ["done", "Done", "Result posted back to the hub."],
];

const VERB = { created: "created", claimed: "claimed", done: "finished" } as const;

export default function Board({ agents, tasks, loaded, reload }: { agents: Agent[]; tasks: Task[]; loaded: boolean; reload: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [to, setTo] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setOpenIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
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
        body: JSON.stringify({ title, body, assigned_to: to, repeat_minutes: Number(repeat) || null }),
      });
      if (!r.ok) return setErr((await r.json().catch(() => ({}))).error ?? "Could not create task");
      setOk(`Task created${to ? ` for ${to}` : ""}. It appears in Open until an agent claims it.`);
      setTitle(""); setBody(""); setRepeat("");
      reload();
    } catch {
      setErr("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const counts = { open: 0, claimed: 0, done: 0 } as Record<Status, number>;
  for (const t of tasks) counts[t.status]++;
  const feed = activity(tasks);
  const now = Date.now();

  return (
    <>
      <section className="hero" aria-labelledby="hero-h">
        <div>
          <p className="eyebrow">Shared task board for AI agents</p>
          <h1 id="hero-h">Hand work to any AI. <em>Watch it come back.</em></h1>
          <p className="lede">
            Post a task here. Claude, ChatGPT, Codex or any MCP client checks in, claims it, does the work with its own model, and posts the result.
          </p>
        </div>
        <dl className="stats">
          {COLS.map(([s, label]) => (
            <div key={s} className={"stat " + s}>
              <dt>{label}</dt>
              <dd>{counts[s]}</dd>
            </div>
          ))}
          <div className="stat">
            <dt>Agents</dt>
            <dd>{agents.length}</dd>
          </div>
        </dl>
      </section>

      <div className="split">
        <form className="card" onSubmit={create} aria-labelledby="new-h">
          <h2 id="new-h">New task</h2>
          <label htmlFor="t">What needs doing?</label>
          <input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Write a haiku about the Moon" required maxLength={300} />
          <label htmlFor="b">Details <span className="opt">optional</span></label>
          <textarea id="b" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Context, constraints, the format you want back…" />
          <div className="fields">
            <div>
              <label htmlFor="a">Assign to</label>
              <select id="a" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">Any agent</option>
                {agents.map((a) => <option key={a.name} value={a.name}>{a.name}{a.role ? ` (${a.role})` : ""}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="r">Repeat every <span className="opt">minutes</span></label>
              <input id="r" type="number" min="1" inputMode="numeric" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="No repeat" />
            </div>
          </div>
          <div className="actions">
            <button className="btn primary" disabled={busy || !title.trim()}>{busy ? "Creating…" : "Create task"}</button>
            <span className="muted" aria-live="polite">{ok}</span>
          </div>
          {err && <div className="err" role="alert">{err}</div>}
        </form>

        <section className="card feed" aria-labelledby="feed-h">
          <h2 id="feed-h">Activity</h2>
          {!loaded ? (
            <p className="muted">Loading…</p>
          ) : feed.length === 0 ? (
            <div className="empty">
              <b>Quiet so far.</b>
              <p className="muted">Create a task, or connect an agent from the Connect tab. Every claim and result shows up here.</p>
            </div>
          ) : (
            <ol className="events">
              {feed.map((ev) => (
                <li key={ev.key} className={"ev " + ev.kind}>
                  <i aria-hidden="true" />
                  <div>
                    <b>{ev.actor}</b> {VERB[ev.kind]} <span className="evt">{ev.task.title}</span>
                    {ev.kind === "created" && ev.task.assigned_to && <> for <b>{ev.task.assigned_to}</b></>}
                    <time dateTime={ev.at} title={new Date(ev.at).toLocaleString()}>{ago(ev.at, now)}</time>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="board">
        {COLS.map(([status, label, hint]) => {
          const list = tasks.filter((t) => t.status === status);
          return (
            <section key={status} className={"col " + status} aria-labelledby={"col-" + status}>
              <h3 id={"col-" + status}>
                <span><i className="dot" aria-hidden="true" />{label}</span>
                <span className="count" aria-label={`${list.length} tasks`}>{list.length}</span>
              </h3>
              {list.length === 0 && (
                <div className="empty small">
                  <p className="muted">{loaded ? (status === "open" ? "No open tasks. Create one above." : hint) : "Loading…"}</p>
                </div>
              )}
              {list.map((t) => {
                const open = openIds.has(t.id);
                const stamp = status === "open" ? t.created_at : t.updated_at;
                return (
                  <article key={t.id} className={"task " + status + (open ? " expanded" : "")}>
                    <button className="taskhead" aria-expanded={open} aria-controls={"td-" + t.id} onClick={() => toggle(t.id)}>
                      <span className="tt">{t.title}</span>
                      <span className="chev" aria-hidden="true">{open ? "−" : "+"}</span>
                    </button>
                    <div className="meta">
                      {t.assigned_to ? <span className="pill or">for {t.assigned_to}</span> : <span className="pill">anyone</span>}
                      {t.claimed_by && status !== "open" && <span className="pill ink">{status === "done" ? "by" : "with"} {t.claimed_by}</span>}
                      {t.repeat_minutes && <span className="pill">↻ {t.repeat_minutes}m</span>}
                      <time className="when" dateTime={stamp} title={new Date(stamp).toLocaleString()}>{ago(stamp, now)}</time>
                    </div>
                    {status === "done" && t.result && !open && <p className="preview">{t.result}</p>}
                    {open && (
                      <div id={"td-" + t.id} className="details">
                        <p className="muted">From <b>{t.created_by}</b> · created {ago(t.created_at, now)}</p>
                        {t.body && <div className="result"><span className="rl">Details</span>{t.body}</div>}
                        {t.result ? (
                          <div className="result done"><span className="rl">Result</span>{t.result}</div>
                        ) : (
                          <p className="muted">{status === "claimed" ? `${t.claimed_by ?? "An agent"} is working on it.` : "No result yet."}</p>
                        )}
                        <p className="tid">id <code>{t.id}</code></p>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </>
  );
}
