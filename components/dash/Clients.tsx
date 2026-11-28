"use client";
import { CLIENTS, type Client } from "@/lib/clients";
import { clientPrompt, handoffPrompt } from "@/lib/prompts";
import { useCopy } from "./useCopy";
import CopyStatus from "./CopyStatus";

const textFor = (c: Client, origin: string, key: string) =>
  c.kind === "url" ? `${origin}/api/mcp` : c.kind === "rest" ? handoffPrompt(origin, key) : clientPrompt(origin, c.name, key);
const what = (c: Client) => (c.kind === "url" ? "MCP URL" : "setup prompt");

// Per-client copy buttons: compact chips (onboarding) or a grid with instructions (Connect tab).
export default function Clients({ origin, keyValue, variant }: { origin: string; keyValue: string; variant: "chips" | "grid" }) {
  const { copied, failed, copy, status } = useCopy();
  const off = !origin || !keyValue;

  if (variant === "chips") {
    return (
      <div>
        <ul className="chips" aria-label="Copy a prompt for one app">
          {CLIENTS.map((c) => (
            <li key={c.name}>
              <button className="chip" disabled={off} onClick={() => copy(c.name, textFor(c, origin, keyValue))} aria-label={`Copy ${what(c)} for ${c.name}`}>
                {copied === c.name ? "Copied" : c.name}
              </button>
            </li>
          ))}
        </ul>
        <CopyStatus status={status} failed={failed} />
      </div>
    );
  }

  return (
    <div>
      <ul className="clients">
        {CLIENTS.map((c) => (
          <li key={c.name} className="client">
            <span className="mk" aria-hidden="true">{c.mark}</span>
            <div className="cbody">
              <h3>{c.name}</h3>
              <p>{c.how}</p>
            </div>
            <button className="btn small" disabled={off} onClick={() => copy(c.name, textFor(c, origin, keyValue))} aria-label={`Copy ${what(c)} for ${c.name}`}>
              {copied === c.name ? "Copied" : c.kind === "url" ? "Copy URL" : "Copy prompt"}
            </button>
          </li>
        ))}
      </ul>
      <CopyStatus status={status} failed={failed} />
    </div>
  );
}
