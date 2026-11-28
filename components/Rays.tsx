"use client";
import { useEffect, useRef } from "react";

// Pixel-grid "rays" that streak in from the left and right edges. Decorative only.
const COLORS = ["#AFD3B4", "#C3DFC7", "#D6E9D8", "#C3DFC7", "#111111"]; // light-green tints + a little ink
const CELL = 9;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function Rays() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;

    const draw = (t: number) => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
      const reach = Math.min(cols * 0.36, 44); // how far a ray can travel in from the edge
      const soft = w < 700 ? 0.4 : 1; // keep text readable on phones
      let y = 0;
      while (y < rows) {
        const band = 2 + Math.floor(hash(y * 3.1) * 5); // each ray is a few rows tall
        for (const side of [0, 1]) {
          const seed = y * 7 + side * 131;
          const wave = 0.55 + 0.45 * Math.sin(t * 0.0009 + hash(seed) * 6.28);
          const len = Math.floor(reach * (0.25 + hash(seed + 1) * 0.75) * wave);
          for (let i = 0; i < len; i++) {
            const k = i / Math.max(len, 1); // 0 at the edge, 1 at the tip
            if (hash(seed + i * 1.7) < 0.12 + k * 0.5) continue; // thin out toward the tip
            const col = COLORS[Math.floor(hash(seed + i * 0.37) * (k < 0.25 ? COLORS.length : COLORS.length - 1))];
            ctx.globalAlpha = (1 - k) * 0.85 * soft;
            ctx.fillStyle = col;
            const x = side === 0 ? i : cols - 1 - i;
            for (let r = 0; r < band && y + r < rows; r++) ctx.fillRect(x * CELL, (y + r) * CELL, CELL - 1, CELL - 1);
          }
        }
        y += band;
      }
      ctx.globalAlpha = 1;
    };

    const loop = (t: number) => {
      if (t - last > 70) { draw(t); last = t; } // about 14 fps is plenty
      raf = requestAnimationFrame(loop);
    };
    if (still) draw(0); else raf = requestAnimationFrame(loop);
    const onResize = () => draw(performance.now());
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);

  return <canvas ref={ref} className="lp-rays" aria-hidden="true" />;
}
