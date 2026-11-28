"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Edges, Line, OrbitControls } from "@react-three/drei";
import { useMemo, useRef } from "react";
import { CanvasTexture, type Mesh } from "three";
import type { Agent, Link, Task } from "@/lib/types";

type P = [number, number, number];

// Label drawn to a canvas texture: no DOM-in-canvas, so tabs unmount cleanly.
function Label({ name, sub, hot }: { name: string; sub: string; hot: boolean }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 144;
    const x = c.getContext("2d")!;
    x.fillStyle = "#F5EFE0"; x.strokeStyle = "#111111"; x.lineWidth = 6;
    x.beginPath(); x.roundRect(8, 8, 496, 76, 38); x.fill(); x.stroke();
    x.fillStyle = "#111111"; x.font = "700 44px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(name, 256, 48);
    x.fillStyle = hot ? "#CC5500" : "#5b564b"; x.font = "700 32px system-ui, sans-serif";
    x.fillText(sub, 256, 116);
    const t = new CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }, [name, sub, hot]);
  return (
    <sprite position={[0, 1.25, 0]} scale={[2.6, 0.73, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

function Node({ agent, pos, working, open }: { agent: Agent; pos: P; working: boolean; open: number }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = pos[1] + Math.sin(t * 1.2 + pos[0]) * 0.12;
    ref.current.scale.setScalar(working ? 1 + Math.sin(t * 4) * 0.06 : 1);
  });
  return (
    <group position={[pos[0], 0, pos[2]]}>
      <mesh ref={ref} position={[0, pos[1], 0]}>
        <boxGeometry args={[1.1, 1.1, 1.1]} />
        <meshStandardMaterial color={working ? "#CC5500" : "#2a251c"} emissive={working ? "#CC5500" : "#000000"} emissiveIntensity={working ? 0.6 : 0} roughness={0.55} />
        <Edges color={working ? "#111111" : "#CC5500"} lineWidth={2} />
      </mesh>
      <group position={[0, pos[1], 0]}><Label name={agent.name} sub={`${agent.role || "agent"}${open ? " · " + open + " open" : ""}`} hot={working || open > 0} /></group>
    </group>
  );
}

export default function Scene({ agents, tasks, links }: { agents: Agent[]; tasks: Task[]; links: Link[] }) {
  const pos = useMemo(() => {
    const m = new Map<string, P>();
    const n = Math.max(agents.length, 1);
    agents.forEach((a, i) => {
      const ang = (i / n) * Math.PI * 2;
      m.set(a.name.toLowerCase(), [Math.cos(ang) * 3.4, (i % 2) * 0.5, Math.sin(ang) * 3.4]);
    });
    return m;
  }, [agents]);

  const working = new Set(tasks.filter((t) => t.status === "claimed" && t.claimed_by).map((t) => t.claimed_by!.toLowerCase()));
  const edge = (a: string, b: string) => {
    const p = pos.get(a.toLowerCase()), q = pos.get(b.toLowerCase());
    return p && q ? ([p, q] as [P, P]) : null;
  };
  // Real handoffs: a task made by one known agent for another.
  const handoffs = new Map<string, [P, P]>();
  for (const t of tasks) {
    if (!t.assigned_to || t.created_by.toLowerCase() === t.assigned_to.toLowerCase()) continue;
    const e = edge(t.created_by, t.assigned_to);
    if (e) handoffs.set(t.created_by + ">" + t.assigned_to, e);
  }

  return (
    <Canvas camera={{ position: [0, 5.5, 8], fov: 45 }} gl={{ alpha: true }} style={{ background: "transparent" }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />
      {agents.map((a) => (
        <Node key={a.name} agent={a} pos={pos.get(a.name.toLowerCase())!} working={working.has(a.name.toLowerCase())} open={tasks.filter((t) => t.status === "open" && t.assigned_to?.toLowerCase() === a.name.toLowerCase()).length} />
      ))}
      {links.map((l) => {
        const e = edge(l.from_agent, l.to_agent);
        return e ? <Line key={l.id} points={e} color="#111111" lineWidth={2.5} /> : null;
      })}
      {[...handoffs.entries()].map(([k, e]) => (
        <Line key={k} points={e.map((p) => [p[0], p[1] + 0.25, p[2]] as P)} color="#CC5500" lineWidth={3} dashed dashSize={0.25} gapSize={0.15} />
      ))}
      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.6} minDistance={5} maxDistance={14} maxPolarAngle={Math.PI / 2.1} />
    </Canvas>
  );
}
