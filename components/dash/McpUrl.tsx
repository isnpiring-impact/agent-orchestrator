"use client";
import { useCopy } from "./useCopy";
import CopyStatus from "./CopyStatus";

export default function McpUrl({ origin }: { origin: string }) {
  const { copied, failed, copy, status } = useCopy();
  const url = `${origin}/api/mcp`;
  return (
    <div className="field-row">
      <span className="keylabel" id="mcp-l">MCP URL</span>
      <code className="keyval" aria-labelledby="mcp-l">{origin ? url : "…"}</code>
      <button className="btn small" disabled={!origin} onClick={() => copy("url", url)} aria-label="Copy MCP URL">
        {copied === "url" ? "Copied" : "Copy"}
      </button>
      <CopyStatus status={status} failed={failed} />
    </div>
  );
}
