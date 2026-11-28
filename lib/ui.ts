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

export const lc = (s: string | null | undefined) => (s ?? "").toLowerCase();

// Show only the start of a secret: "ao_1a2b••••••••".
export const maskKey = (key: string, keep = 8) => (key ? key.slice(0, keep) + "•".repeat(10) : "");

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// How to show an agent's last check-in. Over 36 hours counts as overdue for a once-a-day check.
export function checkinInfo(iso?: string | null, now = Date.now()): { text: string; stale: boolean } {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return { text: "no check-in yet", stale: false };
  const stale = now - t > 36 * 60 * 60 * 1000;
  return { text: `checked in ${ago(iso as string, now)}${stale ? " (overdue)" : ""}`, stale };
}
