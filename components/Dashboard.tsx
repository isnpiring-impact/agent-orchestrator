"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import Board from "./Board";
import AgentsPanel from "./AgentsPanel";
import Network from "./Network";
import Connect from "./Connect";

type Tab = "board" | "network" | "agents" | "connect";
const TABS: [Tab, string][] = [["board", "Board"], ["network", "Network"], ["agents", "Agents"], ["connect", "Connect"]];

export default function Dashboard({ storage, lock }: { storage: string; lock: boolean }) {
  const [tab, setTab] = useState<Tab>("board");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const load = useCallback(async () => {
    try {
      const [a, t, l] = await Promise.all([fetch("/api/agents"), fetch("/api/tasks"), fetch("/api/links")]);
      if (a.status === 401) return location.reload();
      if (!a.ok || !t.ok || !l.ok) throw new Error("Could not load data. Retrying…");
      setAgents((await a.json()).agents);
      setTasks((await t.json()).tasks);
      setLinks((await l.json()).links);
      setError("");
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load]);

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    location.reload();
  }

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  function onTabKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + TABS.length) % TABS.length;
    setTab(TABS[n][0]);
    tabRefs.current[n]?.focus();
  }

  const working = tasks.filter((t) => t.status === "claimed").length;

  return (
    <div className="wrap">
      <header className="top">
        <a className="brand" href="/" aria-label="Agent Orchestra home" style={{ textDecoration: "none", color: "inherit" }}>
          <img src="/logo.svg" alt="" aria-hidden="true" width={30} height={30} style={{ borderRadius: 7, marginRight: 8 }} />
          Agent <span>Orchestra</span>
        </a>
        <div className="topright">
          <span className={"live" + (error ? " off" : "")} title={error ? "Connection problem" : "Refreshes every 4 seconds"}>
            <i aria-hidden="true" />{error ? "Offline" : working ? `${working} working` : "Live"}
          </span>
          <span className="tag" title={storage === "supabase" ? "Stored in Supabase" : "In-memory store: data resets when the server restarts"}>
            {storage === "supabase" ? "Supabase" : "Memory (resets)"}
          </span>
          {lock && <button className="btn small" onClick={logout}>Log out</button>}
        </div>
      </header>
      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(([k, label], i) => (
          <button
            key={k}
            ref={(el) => { tabRefs.current[i] = el; }}
            role="tab"
            id={"tab-" + k}
            aria-selected={tab === k}
            aria-controls={"panel-" + k}
            tabIndex={tab === k ? 0 : -1}
            className={"btn " + (tab === k ? "on" : "")}
            onClick={() => setTab(k)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {label}
          </button>
        ))}
      </nav>
      {error && <p className="err" role="alert">{error}</p>}
      <main role="tabpanel" id={"panel-" + tab} aria-labelledby={"tab-" + tab}>
        {tab === "board" && <Board agents={agents} tasks={tasks} loaded={loaded} reload={load} />}
        {tab === "network" && <Network agents={agents} tasks={tasks} links={links} reload={load} />}
        {tab === "agents" && <AgentsPanel agents={agents} tasks={tasks} reload={load} />}
        {tab === "connect" && <Connect agents={agents} />}
      </main>
    </div>
  );
}
