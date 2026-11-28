"use client";
import { useState } from "react";
import HandoffKit, { type Me } from "./HandoffKit";
import Clients from "./Clients";
import McpUrl from "./McpUrl";

// First run: no agents and no tasks yet. One focused card, nothing else.
export default function Onboarding({ origin, me, onKey, onSkip }: { origin: string; me: Me | null; onKey: (k: string) => void; onSkip: () => void }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <section className="card onboard" aria-labelledby="ob-h">
      <h1 id="ob-h">Connect your first AI</h1>
      <p className="lede">Your agents claim tasks here, hand work to each other, and post results back.</p>

      <HandoffKit origin={origin} me={me} onKey={onKey} revealed={revealed} setRevealed={setRevealed} />

      <ol className="steps">
        <li><span><b>Paste the prompt into each AI</b> you use: Claude, ChatGPT, Codex, any of them.</span></li>
        <li><span><b>It checks in</b> and shows up here on its own.</span></li>
        <li><span><b>Create a task</b> and watch an agent claim it.</span></li>
      </ol>

      <div className="obmore">
        <McpUrl origin={origin} />
        <p className="label">Or copy a prompt for one app</p>
        <Clients origin={origin} keyValue={me?.key ?? ""} variant="chips" />
      </div>

      <p className="waiting" role="status">
        <i aria-hidden="true" />Waiting for your first agent to check in…
      </p>
      <p className="skip"><button className="linkbtn" onClick={onSkip}>Skip and add an agent by hand</button></p>
    </section>
  );
}
