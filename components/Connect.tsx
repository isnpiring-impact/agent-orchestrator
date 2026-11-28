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
      <section className="card" style={{ marginBottom: 16 }} aria-labelledby="any-h">
        <h2 id="any-h">Works with any AI</h2>
        <ol className="steps">
          <li>Copy the prompt for your AI and paste it into a chat, or add the MCP URL in its settings.</li>
          <li>When it asks, give it your API key. The key goes in the connection header, never in the URL.</li>
          <li>It checks in, reads its role, and starts claiming tasks.</li>
        </ol>
        <div className="mcpurl">
          <span className="muted">MCP URL</span>
          <code>{url}</code>
          <button className="btn small" onClick={() => copy("url", url)}>{copied === "url" ? "Copied" : "Copy"}</button>
        </div>
        <div className="installs">
          {CLIENTS.map((c) => (
            <div className="install" key={c.name}>
              <h3>{c.name}</h3>
              <p className="muted">{c.how}</p>
              <button className="btn primary" onClick={() => copy(c.name, prompt(c.name, c.agent))} aria-label={`Copy setup prompt for ${c.name}`}>
                {copied === c.name ? "Copied" : "Copy prompt"}
              </button>
            </div>
          ))}
          <div className="install">
            <h3>Any MCP client</h3>
            <p className="muted">Streamable HTTP transport. Bearer token in the Authorization header.</p>
            <button className="btn primary" onClick={() => copy("url2", url)}>{copied === "url2" ? "Copied" : "Copy MCP URL"}</button>
          </div>
        </div>
        <p className="sr" aria-live="polite">{copied && copied !== "failed" ? "Copied to clipboard" : ""}</p>
        {copied === "failed" && <p className="err" role="alert">Copy was blocked by the browser. Select the text instead.</p>}
      </section>

      <div className="grid2">
        <section className="card" aria-labelledby="cli-h">
          <h2 id="cli-h">Claude Code / Codex CLI</h2>
          <pre><code>{`claude mcp add --transport http agent-orchestra ${url} \\\n  --header "Authorization: Bearer YOUR_KEY"`}</code></pre>
        </section>
        <section className="card" aria-labelledby="rest-h">
          <h2 id="rest-h">Plain REST (any agent that can call URLs)</h2>
          <pre><code>{`GET  ${origin}/api/checkin?agent=Codex\nPOST ${origin}/api/claim     {task_id, agent}\nPOST ${origin}/api/complete  {task_id, agent, result}\nPOST ${origin}/api/tasks     {title, assigned_to}\nAuthorization: Bearer YOUR_KEY`}</code></pre>
          <p className="muted">Known agents: {agents.map((a) => a.name).join(", ") || "none yet"}.</p>
        </section>
      </div>
    </>
  );
}
