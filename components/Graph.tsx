"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Agent, Link, Task } from "@/lib/types";
import { lc } from "@/lib/ui";

type XY = { x: number; y: number };
const STORE = "ao.graph.v1";
const NODE_H = 58;

function loadSaved(): Record<string, XY> {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function save(p: Record<string, XY>) {
  try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* storage blocked: layout just won't persist */ }
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

// Point where the ray from a box center toward (tx,ty) leaves the box (plus padding).
function exitPoint(c: XY, tx: number, ty: number, hw: number, hh: number): XY {
  const dx = tx - c.x, dy = ty - c.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

export default function Graph({ agents, tasks, links }: { agents: Agent[]; tasks: Task[]; links: Link[] }) {
  const uid = useId().replace(/:/g, "");
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Positions are stored normalized (0..1) so the layout survives resizes.
  const [saved, setSaved] = useState<Record<string, XY>>({});
  const [drag, setDrag] = useState<{ key: string; dx: number; dy: number } | null>(null);

  useEffect(() => setSaved(loadSaved()), []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const nodeW = w < 520 ? 124 : 168;
  const chars = w < 520 ? 13 : 18;

  const clamp = useCallback(
    (p: XY): XY => ({
      x: Math.min(Math.max(p.x, nodeW / 2 + 10), Math.max(nodeW / 2 + 10, w - nodeW / 2 - 14)),
      y: Math.min(Math.max(p.y, NODE_H / 2 + 10), Math.max(NODE_H / 2 + 10, h - NODE_H / 2 - 14)),
    }),
    [w, h, nodeW],
  );

  const pos = useMemo(() => {
    const m = new Map<string, XY>();
    const n = Math.max(agents.length, 1);
    const rx = Math.max(0, w / 2 - nodeW / 2 - 24), ry = Math.max(0, h / 2 - NODE_H / 2 - 28);
    agents.forEach((a, i) => {
      const k = lc(a.name);
      const s = saved[k];
      const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
      // Narrow screens: zigzag down the column, so cards never crowd side by side.
      const zig = { x: n === 1 ? w / 2 : i % 2 ? w * 0.66 : w * 0.34, y: ((i + 0.5) / n) * h };
      const ring = n === 1 ? { x: w / 2, y: h / 2 } : { x: w / 2 + Math.cos(ang) * rx, y: h / 2 + Math.sin(ang) * ry };
      const p = s ? { x: s.x * w, y: s.y * h } : w < 520 ? zig : ring;
      m.set(k, clamp(p));
    });
    return m;
  }, [agents, saved, w, h, nodeW, clamp]);

  const working = new Map<string, number>();
  const openFor = new Map<string, number>();
  for (const t of tasks) {
    if (t.status === "claimed" && t.claimed_by) working.set(lc(t.claimed_by), (working.get(lc(t.claimed_by)) ?? 0) + 1);
    if (t.status === "open" && t.assigned_to) openFor.set(lc(t.assigned_to), (openFor.get(lc(t.assigned_to)) ?? 0) + 1);
  }

  // Real handoffs: tasks one known agent created for another. Count per direction.
  const handoffs = new Map<string, { from: string; to: string; n: number; live: boolean }>();
  for (const t of tasks) {
    const f = lc(t.created_by), to = lc(t.assigned_to);
    if (!to || f === to || !pos.has(f) || !pos.has(to)) continue;
    const k = f + ">" + to;
    const e = handoffs.get(k) ?? { from: f, to, n: 0, live: false };
    e.n++;
    if (t.status !== "done") e.live = true;
    handoffs.set(k, e);
  }

  function curve(from: string, to: string, bend: number) {
    const a = pos.get(from), b = pos.get(to);
    if (!a || !b) return null;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Control point offset perpendicular to the direction, so A→B and B→A curve apart.
    const c = { x: (a.x + b.x) / 2 - (dy / len) * len * bend, y: (a.y + b.y) / 2 + (dx / len) * len * bend };
    const hw = nodeW / 2 + 6, hh = NODE_H / 2 + 6;
    const s = exitPoint(a, c.x, c.y, hw, hh);
    const e = exitPoint(b, c.x, c.y, hw + 4, hh + 4);
    const mid = { x: 0.25 * s.x + 0.5 * c.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * c.y + 0.25 * e.y };
    return { d: `M${s.x.toFixed(1)},${s.y.toFixed(1)} Q${c.x.toFixed(1)},${c.y.toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`, mid };
  }

  function toLocal(e: React.PointerEvent): XY {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function commit(key: string, p: XY) {
    const next = { ...saved, [key]: { x: p.x / w, y: p.y / h } };
    setSaved(next);
    return next;
  }
  function onDown(e: React.PointerEvent, key: string) {
    if (e.button !== 0) return;
    const p = toLocal(e), c = pos.get(key)!;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDrag({ key, dx: p.x - c.x, dy: p.y - c.y });
  }
  function onMove(e: React.PointerEvent) {
    if (!drag) return;
    const p = toLocal(e);
    commit(drag.key, clamp({ x: p.x - drag.dx, y: p.y - drag.dy }));
  }
  function onUp() {
    if (!drag) return;
    setDrag(null);
    save(saved);
  }
  function onKey(e: React.KeyboardEvent, key: string) {
    const step = e.shiftKey ? 40 : 12;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const c = pos.get(key)!;
    save(commit(key, clamp({ x: c.x + d[0], y: c.y + d[1] })));
  }
  function reset() {
    setSaved({});
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
  }

  const ready = w > 0 && h > 0;

  return (
    <div className="graph" ref={box}>
      {ready && agents.length === 0 && (
        <div className="graphempty"><b>No agents yet.</b><p className="muted">Add one in the Agents tab, or connect an AI from Connect.</p></div>
      )}
      {ready && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="group" aria-label="Agent network graph" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <defs>
            <marker id={uid + "ink"} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#111" />
            </marker>
            <marker id={uid + "or"} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#CC5500" />
            </marker>
          </defs>

          <g aria-hidden="true">
            {links.map((l) => {
              const c = curve(lc(l.from_agent), lc(l.to_agent), 0.12);
              return c ? <path key={l.id} d={c.d} className="edge" markerEnd={`url(#${uid}ink)`} /> : null;
            })}
            {[...handoffs.entries()].map(([k, hf]) => {
              const c = curve(hf.from, hf.to, 0.26);
              if (!c) return null;
              return (
                <g key={k}>
                  <path d={c.d} className={"edge handoff" + (hf.live ? " live" : "")} markerEnd={`url(#${uid}or)`} />
                  <g transform={`translate(${c.mid.x},${c.mid.y})`}>
                    <rect x={-11} y={-10} width={22} height={20} rx={10} className="ebadge" />
                    <text textAnchor="middle" dy="4" className="ebadget">{hf.n}</text>
                  </g>
                </g>
              );
            })}
          </g>

          {agents.map((a) => {
            const k = lc(a.name);
            const p = pos.get(k);
            if (!p) return null;
            const busy = working.get(k) ?? 0;
            const open = openFor.get(k) ?? 0;
            const sub = busy ? `working${open ? ` · ${open} open` : ""}` : open ? `${open} open` : a.role || "agent";
            const x = -nodeW / 2, y = -NODE_H / 2;
            return (
              <g
                key={a.name}
                className={"node" + (busy ? " busy" : "") + (drag?.key === k ? " dragging" : "")}
                transform={`translate(${p.x},${p.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${a.name}, ${a.role || "agent"}${busy ? ", working on a task" : ""}${open ? `, ${open} open` : ""}. Drag or use arrow keys to move.`}
                onPointerDown={(e) => onDown(e, k)}
                onKeyDown={(e) => onKey(e, k)}
              >
                {busy > 0 && <rect className="pulse" x={x} y={y} width={nodeW} height={NODE_H} rx={16} />}
                <rect className="shadow" x={x + 4} y={y + 4} width={nodeW} height={NODE_H} rx={16} />
                <rect className="body" x={x} y={y} width={nodeW} height={NODE_H} rx={16} />
                <circle cx={x + 18} cy={0} r={7} fill={a.color || "#CC5500"} stroke="#111" strokeWidth={1.5} />
                <text x={x + 34} y={-4} className="nname">{clip(a.name, chars)}</text>
                <text x={x + 34} y={15} className={"nsub" + (busy || open ? " hot" : "")}>{clip(sub, chars + 3)}</text>
              </g>
            );
          })}
        </svg>
      )}
      {ready && agents.length > 0 && Object.keys(saved).length > 0 && (
        <button className="btn small reset" onClick={reset}>Reset layout</button>
      )}
    </div>
  );
}
