"use client";
import { useState } from "react";
import { handoffPrompt, syncPrompt } from "@/lib/prompts";
import { maskKey } from "@/lib/ui";
import { useCopy } from "./useCopy";
import CopyStatus from "./CopyStatus";

export type Me = { email: string; key: string; key_prefix: string };

// The one-button handoff plus the personal API key. Used by onboarding and the Connect tab.
export default function HandoffKit({
  origin,
  me,
  onKey,
  revealed,
  setRevealed,
}: {
  origin: string;
  me: Me | null;
  onKey: (key: string) => void;
  revealed: boolean;
  setRevealed: (v: boolean) => void;
}) {
  const { copied, failed, copy, status } = useCopy();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rotated, setRotated] = useState(false);
  const key = me?.key ?? "";

  async function rotate() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/me/key", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || typeof j.key !== "string") throw new Error(j.error ?? "Could not generate a new key");
      onKey(j.key);
      setConfirm(false);
      setRotated(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not generate a new key");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kit">
      <button className="btn primary big" disabled={!key || !origin} onClick={() => copy("handoff", handoffPrompt(origin, key))}>
        {copied === "handoff" ? "Copied" : "Hand off to all of your agents"}
      </button>
      <p className="hint">Copies one prompt with your key in it. Paste it into any AI chat.</p>

      <button className="btn big" disabled={!key || !origin} onClick={() => copy("sync", syncPrompt(origin, key))}>
        {copied === "sync" ? "Copied" : "Sync your agents (daily check-in)"}
      </button>
      <p className="hint">Paste the same prompt into each AI. Each one checks in now, shows up under Agents, then checks in once a day.</p>

      <div className="keyrow">
        <span className="keylabel" id="key-l">Your API key</span>
        <code className="keyval" aria-labelledby="key-l">{key ? (revealed ? key : maskKey(key)) : "Loading…"}</code>
        <span className="keybtns">
          <button className="btn small" disabled={!key} aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
            {revealed ? "Hide" : "Reveal"}
          </button>
          <button className="btn small" disabled={!key} onClick={() => copy("key", key)}>
            {copied === "key" ? "Copied" : "Copy key"}
          </button>
        </span>
      </div>

      {!confirm ? (
        <p className="quietrow">
          <button className="linkbtn" disabled={!key} onClick={() => { setConfirm(true); setRotated(false); }}>Generate new key</button>
          {rotated && <span className="ok" role="status">New key ready. Copy the prompt again for each AI.</span>}
        </p>
      ) : (
        <div className="confirm" role="group" aria-labelledby="rot-l">
          <p id="rot-l">The current key stops working right away. Every AI using it will need the new prompt.</p>
          <div className="actions">
            <button className="btn small primary" disabled={busy} onClick={rotate}>{busy ? "Generating…" : "Generate new key"}</button>
            <button className="btn small" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <CopyStatus status={status} failed={failed} />
    </div>
  );
}
