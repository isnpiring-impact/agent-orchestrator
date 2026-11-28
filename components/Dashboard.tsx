"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import { plural } from "@/lib/ui";
import Board from "./Board";
import AgentsPanel from "./AgentsPanel";
import Connect from "./Connect";
import Onboarding from "./dash/Onboarding";
import type { Me } from "./dash/HandoffKit";

type Tab = "tasks" | "agents" | "connect";
const TABS: [Tab, string][] = [["tasks", "Tasks"], ["agents", "Agents"], ["connect", "Connect"]];

export default function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>("tasks");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [origin, setOrigin] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState(false);
  const [notice, setNotice] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const meRef = useRef<Me | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, t, l] = await Promise.all([fetch("/api/agents"), fetch("/api/tasks"), fetch("/api/links")]);
      if (a.status === 401) return location.reload();
      if (!a.ok || !t.ok || !l.ok) throw new Error("Could not load your data. Retrying…");
      const [aj, tj, lj] = await Promise.all([a.json(), t.json(), l.json()]);
      setAgents(aj.agents ?? []);
      setTasks(tj.tasks ?? []);
      setLinks(lj.links ?? []);
      setError("");
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your data. Retrying…");
    }
    if (!meRef.current) {
      try {
        const r = await fetch("/api/me");
        if (r.ok) {
          const j = await r.json();
          if (typeof j.key === "string") setMe((meRef.current = j));
        }
      } catch { /* retried on the next poll */ }
    }
  }, []);

  useEffect(() => {
    setOrigin(location.origin);
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load]);

  const setKey = (key: string) => setMe((m) => (meRef.current = m ? { ...m, key, key_prefix: key.slice(0, 8) } : m));

  const firstRun = loaded && !skipped && agents.length === 0 && tasks.length === 0;

  // When the first agent checks in during onboarding, switch to the board and say so.
  const wasFirstRun = useRef(false);
  useEffect(() => {
    if (wasFirstRun.current && !firstRun && agents.length > 0) {
      setNotice(`${agents[0].name} connected`);
      setTab("tasks");
    }
    wasFirstRun.current = firstRun;
  }, [firstRun, agents]);

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  function onTabKey(e: React.KeyboardEvent, i: number) {
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const j = (n + TABS.length) % TABS.length;
    setTab(TABS[j][0]);
    tabRefs.current[j]?.focus();
  }

  const working = new Set(tasks.filter((t) => t.status === "claimed" && t.claimed_by).map((t) => t.claimed_by!.toLowerCase())).size;
  const open = tasks.filter((t) => t.status === "open").length;

  return (
    <div className="wrap dash">
      <header className="top">
        <a className="brand" href="/" aria-label="Agent Orchestra home">
          <img src="/logo.svg" alt="" width={26} height={26} />
          <span>Agent <em>Orchestra</em></span>
        </a>
        <div className="topright">
          <span className={"sdot" + (error ? " off" : "")} role="img" aria-label={error ? "Connection problem" : "Connected, refreshes every 4 seconds"} title={error ? "Connection problem" : "Live"} />
          <span className="email" title={email}>{email}</span>
          <form method="post" action="/auth/signout">
            <button type="submit" className="btn small">Sign out</button>
          </form>
        </div>
      </header>

      {error && <p className="err banner" role="alert">{error}</p>}

      {!loaded ? (
        <p className="muted loading">Loading…</p>
      ) : firstRun ? (
        <Onboarding origin={origin} me={me} onKey={setKey} onSkip={() => { setSkipped(true); setTab("agents"); }} />
      ) : (
        <>
          {notice && (
            <div className="notice" role="status">
              <span><b>{notice}.</b> Create a task below to hand it work.</span>
              <button className="x" onClick={() => setNotice("")} aria-label="Dismiss">×</button>
            </div>
          )}
          <div className="tabbar">
            <div className="tabs" role="tablist" aria-label="Sections">
              {TABS.map(([k, label], i) => (
                <button
                  key={k}
                  ref={(el) => { tabRefs.current[i] = el; }}
                  role="tab"
                  id={"tab-" + k}
                  aria-selected={tab === k}
                  aria-controls={"panel-" + k}
                  tabIndex={tab === k ? 0 : -1}
                  className="tab"
                  onClick={() => setTab(k)}
                  onKeyDown={(e) => onTabKey(e, i)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="status">
              {plural(agents.length, "agent")}{working > 0 && `, ${working} working`}{open > 0 && `, ${open} open`}
            </p>
          </div>
          <main role="tabpanel" id={"panel-" + tab} aria-labelledby={"tab-" + tab} className="panel">
            {tab === "tasks" && <Board agents={agents} tasks={tasks} reload={load} onConnect={() => setTab("connect")} />}
            {tab === "agents" && <AgentsPanel agents={agents} tasks={tasks} links={links} reload={load} startAdding={skipped && agents.length === 0} origin={origin} keyValue={me?.key ?? ""} />}
            {tab === "connect" && <Connect origin={origin} me={me} onKey={setKey} />}
          </main>
        </>
      )}
    </div>
  );
}
