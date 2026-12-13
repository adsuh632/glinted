"use client";

import { useEffect, useRef } from "react";

const N = 96;
const GROUPS = 5;
const COLORS = ["#7ea8ff", "#b49cff", "#f2c14e"]; // pastel blue, lilac, warm yellow

type P = { sx: number; sy: number; seed: number; group: number; t: number; color: string };

function rand(i: number) {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/**
 * Scattered dots that gather into a wave as the analysis moves along. Each finished step
 * pulls in another fifth of them, so the shape fills in with real progress, not a timer.
 * Under reduced motion it draws still frames instead of animating.
 */
export function GatherCanvas({ done, total = GROUPS }: { done: number; total?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(done);
  const parts = useRef<P[]>(
    Array.from({ length: N }, (_, i) => ({
      sx: rand(i + 1),
      sy: rand(i + 101),
      seed: rand(i + 201) * Math.PI * 2,
      // Spread each group along the whole wave, so every step adds dots everywhere.
      group: Math.floor(rand(i + 301) * GROUPS),
      t: 0,
      color: COLORS[i % COLORS.length],
    })),
  );
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const time = reduce ? 0 : (now - start) / 1000;
      const joined = (doneRef.current / total) * GROUPS;
      ctx.clearRect(0, 0, w, h);
      const pts: { x: number; y: number; t: number }[] = [];
      parts.current.forEach((p, i) => {
        const goal = p.group < joined ? 1 : 0;
        p.t = reduce ? goal : p.t + (goal - p.t) * 0.045;
        const e = p.t * p.t * (3 - 2 * p.t); // smoothstep
        const pad = 16;
        // Scattered: a slow wander around a random spot.
        const fx = pad + p.sx * (w - pad * 2) + Math.sin(time * 0.6 + p.seed) * 10;
        const fy = pad + p.sy * (h - pad * 2) + Math.cos(time * 0.5 + p.seed) * 8;
        // Gathered: a place on a gently moving wave.
        const u = i / (N - 1);
        const tx = pad + u * (w - pad * 2);
        const ty = h / 2 + Math.sin(u * Math.PI * 3 + time * 1.2) * h * 0.22 + Math.sin(u * Math.PI * 7 - time) * h * 0.04;
        const x = fx + (tx - fx) * e;
        const y = fy + (ty - fy) * e;
        pts.push({ x, y, t: e });
        ctx.globalAlpha = 0.35 + 0.6 * e;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, 2 + 1.2 * e, 0, Math.PI * 2);
        ctx.fill();
      });
      // Fine lines between neighbours that have joined: the "network" look.
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#9aa8ff";
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const k = Math.min(a.t, b.t);
        if (k < 0.6) continue;
        ctx.globalAlpha = (k - 0.6) * 0.9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    redraw.current = () => {
      if (reduce) draw(performance.now());
    };
    const ro = new ResizeObserver(() => {
      size();
      if (reduce) draw(performance.now());
    });
    ro.observe(canvas);
    if (reduce) draw(performance.now());
    else raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [total]);

  // The animation reads the latest step count; still frames redraw when a step finishes.
  useEffect(() => {
    doneRef.current = done;
    redraw.current();
  }, [done]);

  return <canvas ref={ref} aria-hidden className="block h-full w-full" />;
}
