import type { Task } from "./types";

// Client-side display helpers. No server or DB behavior lives here.

export function ago(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}d ago` : new Date(t).toLocaleDateString();
}

export type Activity = { key: string; at: string; kind: "created" | "claimed" | "done"; actor: string; task: Task };

// The API stores no event log, so the feed is derived from each task's current state.
// A task contributes "created", plus "claimed" or "done" at its last update.
export function activity(tasks: Task[], limit = 14): Activity[] {
  const out: Activity[] = [];
  for (const t of tasks) {
    out.push({ key: t.id + ":c", at: t.created_at, kind: "created", actor: t.created_by || "human", task: t });
    if (t.status === "claimed") out.push({ key: t.id + ":k", at: t.updated_at, kind: "claimed", actor: t.claimed_by ?? "an agent", task: t });
    if (t.status === "done") out.push({ key: t.id + ":d", at: t.updated_at, kind: "done", actor: t.claimed_by ?? "an agent", task: t });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export const lc = (s: string | null | undefined) => (s ?? "").toLowerCase();
