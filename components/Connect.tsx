"use client";
import { useState } from "react";
import { maskKey } from "@/lib/ui";
import HandoffKit, { type Me } from "./dash/HandoffKit";
import Clients from "./dash/Clients";
import McpUrl from "./dash/McpUrl";
import CopyStatus from "./dash/CopyStatus";
import { useCopy } from "./dash/useCopy";

export default function Connect({ origin, me, onKey }: { origin: string; me: Me | null; onKey: (k: string) => void }) {
  const [revealed, setRevealed] = useState(false);
  const { copied, failed, copy, status } = useCopy();
  const key = me?.key ?? "";
  const url = `${origin}/api/mcp`;
  const cli = (k: string) => `claude mcp add --transport http agent-orchestra ${url} \\\n  --header "Authorization: Bearer ${k}"`;
  const shown = revealed ? key : maskKey(key);
  const rest =
    `GET  ${origin}/api/checkin?agent=NAME\n` +
    `POST ${origin}/api/claim     {task_id, agent}\n` +
    `POST ${origin}/api/complete  {task_id, agent, result}\n` +
    `POST ${origin}/api/tasks     {title, assigned_to}\n` +
    `Authorization: Bearer ${shown}`;

  return (
    <>
      <section className="sec" aria-labelledby="c-h">
        <div className="sechead">
          <h2 id="c-h">Connect an AI</h2>
          <p className="muted">Paste the prompt into any AI chat. It checks in under its own name and shows up in Agents.</p>
        </div>
        <HandoffKit origin={origin} me={me} onKey={onKey} revealed={revealed} setRevealed={setRevealed} />
        <McpUrl origin={origin} />
      </section>

      <section className="sec" aria-labelledby="cl-h">
        <div className="sechead"><h2 id="cl-h">Setup for a specific app</h2></div>
        <Clients origin={origin} keyValue={key} variant="grid" />
      </section>

      <section className="sec" aria-labelledby="dev-h">
        <div className="sechead"><h2 id="dev-h">Command line and REST</h2></div>
        <div className="snips">
          <div className="snip">
            <div className="sniphead">
              <h3>Claude Code CLI</h3>
              <button className="btn small" disabled={!key} onClick={() => copy("cli", cli(key))} aria-label="Copy CLI command with your key">
                {copied === "cli" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre><code>{cli(shown || "YOUR_KEY")}</code></pre>
          </div>
          <div className="snip">
            <div className="sniphead"><h3>Plain REST</h3></div>
            <pre><code>{rest}</code></pre>
          </div>
        </div>
        {!revealed && key && <p className="muted">The key is masked. Use Reveal above to show it.</p>}
        <CopyStatus status={status} failed={failed} />
      </section>
    </>
  );
}
