"use client";
import { useCallback, useEffect, useState } from "react";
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
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [a, t, l] = await Promise.all([fetch("/api/agents"), fetch("/api/tasks"), fetch("/api/links")]);
      if (a.status === 401) return location.reload();
      if (!a.ok || !t.ok || !l.ok) throw new Error("Could not load data");
      setAgents((await a.json()).agents);
      setTasks((await t.json()).tasks);
      setLinks((await l.json()).links);
      setError("");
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

  return (
    <div className="wrap">
      <div className="top">
        <div className="brand">Agent <span>Orchestra</span></div>
        <div className="row" style={{ flex: "0 0 auto" }}>
          <span className="tag">{storage === "supabase" ? "Supabase" : "Memory (resets)"}</span>
          {lock && <button className="btn small" onClick={logout}>Log out</button>}
        </div>
      </div>
      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={"btn " + (tab === k ? "on" : "")} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {error && <p className="err">{error}</p>}
      {tab === "board" && <Board agents={agents} tasks={tasks} reload={load} />}
      {tab === "network" && <Network agents={agents} tasks={tasks} links={links} reload={load} />}
      {tab === "agents" && <AgentsPanel agents={agents} reload={load} />}
      {tab === "connect" && <Connect agents={agents} />}
    </div>
  );
}
