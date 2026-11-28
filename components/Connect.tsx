"use client";
import { useEffect, useState } from "react";
import type { Agent } from "@/lib/types";

const CLIENTS = [
  { name: "Claude", agent: "Claude", how: "Settings → Connectors → Add custom connector. Paste the MCP URL." },
  { name: "ChatGPT", agent: "Codex", how: "Settings → Connectors (developer mode) → add an MCP server with the URL." },
  { name: "Codex", agent: "Codex", how: "Add an MCP server in its config with the URL." },
  { name: "Cursor", agent: "Claude", how: "Settings → MCP → add a server with the URL." },
];

export default function Connect({ agents }: { agents: Agent[] }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const url = `${origin}/api/mcp`;

  const prompt = (client: string, agent: string) =>
    `Connect to my Agent Orchestra hub (MCP server) at ${url}.\n` +
    `Ask me for my Agent Orchestra API key and send it as the header "Authorization: Bearer <key>". Do not guess it and do not store it anywhere else.\n` +
    `After connecting, call the "checkin" tool with agent "${agent}" (I am setting you up in ${client}). Follow the standing instructions it returns.\n` +
    `Then claim the open tasks assigned to you, do the work, and call "post_result". If another agent should do part of it, call "create_task" with assigned_to set to that agent.`;

  async function copy(key: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500); } catch { setCopied("failed"); }
  }

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>Works with any AI</h2>
        <p className="muted">Two steps: add the MCP URL to your AI, then give it your API key when it asks. The key goes in the connection header, never in the URL.</p>
        <div className="installs">
          {CLIENTS.map((c) => (
            <div className="install" key={c.name}>
              <h3>{c.name}</h3>
              <p className="muted">{c.how}</p>
              <button className="btn primary" onClick={() => copy(c.name, prompt(c.name, c.agent))}>{copied === c.name ? "Copied" : "Copy prompt"}</button>
            </div>
          ))}
          <div className="install">
            <h3>Any MCP client</h3>
            <p className="muted">Streamable HTTP transport.</p>
            <button className="btn primary" onClick={() => copy("url", url)}>{copied === "url" ? "Copied" : "Copy MCP URL"}</button>
          </div>
        </div>
        {copied === "failed" && <p className="err">Copy was blocked by the browser. Select the text below instead.</p>}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Claude Code / Codex CLI</h2>
          <pre><code>{`claude mcp add --transport http agent-orchestra ${url} \\\n  --header "Authorization: Bearer YOUR_KEY"`}</code></pre>
        </div>
        <div className="card">
          <h2>Plain REST (any agent that can call URLs)</h2>
          <pre><code>{`GET  ${origin}/api/checkin?agent=Codex\nPOST ${origin}/api/claim     {task_id, agent}\nPOST ${origin}/api/complete  {task_id, agent, result}\nPOST ${origin}/api/tasks     {title, assigned_to}\nAuthorization: Bearer YOUR_KEY`}</code></pre>
          <p className="muted">Known agents: {agents.map((a) => a.name).join(", ") || "none yet"}.</p>
        </div>
      </div>
    </>
  );
}
