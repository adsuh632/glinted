"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface ComparePoint {
  label: string; // axis label, e.g. "Mon"
  fullLabel: string; // tooltip, e.g. "Monday, Dec 8"
  cur: number | null;
  prev: number | null;
}

/**
 * This period vs the one before, as two lines over the same days. The current period is
 * a solid 2px line with a soft gradient area; the previous one is a dashed muted line.
 * Hovering or arrowing through the days shows both values. A table view is included for
 * screen readers. Gaps (null) are days with nothing recorded.
 */
export function CompareChart({
  points,
  unit,
  curLabel,
  prevLabel,
  height: minHeight = 220,
  fill = false,
}: {
  points: ComparePoint[];
  unit: string;
  curLabel: string;
  prevLabel: string;
  height?: number;
  /** Grow taller to fill the space its parent gives it (the parent must be a flex column). */
  fill?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [areaHeight, setAreaHeight] = useState(minHeight);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    const a = plot.current;
    const ra = fill && a ? new ResizeObserver(([e]) => setAreaHeight(Math.max(minHeight, Math.floor(e.contentRect.height)))) : null;
    if (ra && a) ra.observe(a);
    return () => {
      ro.disconnect();
      ra?.disconnect();
    };
  }, [fill, minHeight]);
  const height = fill ? areaHeight : minHeight;

  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const w = width - padL - padR;
  const h = height - padT - padB;
  const values = points.flatMap((p) => [p.cur, p.prev]).filter((v): v is number => v != null);
  const rawMax = Math.max(1, ...values);
  const step = rawMax <= 5 ? 1 : rawMax <= 20 ? 5 : rawMax <= 50 ? 10 : rawMax <= 200 ? 50 : 100;
  const top = Math.ceil(rawMax / step) * step;
  const x = (i: number) => padL + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => padT + h - (v / top) * h;

  // Smooth line through runs of non-null points (Catmull-Rom, clamped so it never dips below 0).
  function path(key: "cur" | "prev") {
    const runs: [number, number][][] = [];
    let run: [number, number][] = [];
    points.forEach((p, i) => {
      const v = p[key];
      if (v == null) {
        if (run.length) runs.push(run);
        run = [];
      } else run.push([x(i), y(v)]);
    });
    if (run.length) runs.push(run);
    const base = padT + h;
    return runs
      .map((r) => {
        if (r.length === 1) return `M${r[0][0] - 0.01},${r[0][1]}L${r[0][0] + 0.01},${r[0][1]}`;
        let d = `M${r[0][0]},${r[0][1]}`;
        for (let i = 0; i < r.length - 1; i++) {
          const p0 = r[i - 1] ?? r[i];
          const p1 = r[i];
          const p2 = r[i + 1];
          const p3 = r[i + 2] ?? p2;
          const c1y = Math.min(base, p1[1] + (p2[1] - p0[1]) / 6);
          const c2y = Math.min(base, p2[1] - (p3[1] - p1[1]) / 6);
          d += `C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`;
        }
        return d;
      })
      .join("");
  }
  function area() {
    // Area under the current line, per run.
    const segs: string[] = [];
    let start = -1;
    points.forEach((p, i) => {
      if (p.cur != null && start < 0) start = i;
      if ((p.cur == null || i === points.length - 1) && start >= 0) {
        const end = p.cur == null ? i - 1 : i;
        segs.push(`${x(start)},${end}`);
        start = -1;
      }
    });
    return segs;
  }

  const curPath = path("cur");
  const prevPath = path("prev");
  const base = padT + h;
  const labelEvery = points.length > 14 ? Math.ceil(points.length / 7) : 1;
  const a = active != null ? points[active] : null;

  return (
    <div ref={wrap} className={fill ? "relative flex flex-1 flex-col" : "relative"}>
      <ul className="mb-3 flex flex-wrap gap-4 text-[12.5px] text-muted" aria-hidden>
        <li className="flex items-center gap-2">
          <span className="h-[3px] w-5 rounded-full" style={{ background: "linear-gradient(90deg, var(--color-accent), var(--ring-3))" }} />
          {curLabel}
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-muted/60" />
          {prevLabel}
        </li>
      </ul>
      <div ref={plot} className={fill ? "relative flex-1" : undefined} style={fill ? { minHeight } : undefined}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${unit}: ${curLabel} compared with ${prevLabel}`}
        tabIndex={0}
        className={`${fill ? "absolute inset-x-0 top-0" : ""} block overflow-visible outline-none focus-visible:outline-2`}
        onMouseLeave={() => setActive(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const rel = (e.clientX - r.left - padL) / w;
          setActive(Math.max(0, Math.min(points.length - 1, Math.round(rel * (points.length - 1)))));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActive((v) => Math.min(points.length - 1, (v ?? -1) + 1));
          if (e.key === "ArrowLeft") setActive((v) => Math.max(0, (v ?? points.length) - 1));
        }}
        onBlur={() => setActive(null)}
      >
        <defs>
          <linearGradient id={`l${id}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--color-accent)" />
            <stop offset="1" stopColor="var(--ring-3)" />
          </linearGradient>
          <linearGradient id={`f${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-iris-2)" stopOpacity="0.45" />
            <stop offset="1" stopColor="var(--color-iris-2)" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`c${id}`}>
            {area().map((s, i) => {
              const [x0, endIdx] = s.split(",").map(Number);
              return <rect key={i} x={x0} y={0} width={Math.max(1, x(endIdx) - x0)} height={height} />;
            })}
          </clipPath>
        </defs>
        {/* recessive grid: top value, middle, baseline */}
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={padL} x2={padL + w} y1={padT + h * t} y2={padT + h * t} stroke="var(--color-border)" strokeDasharray={t === 1 ? undefined : "3 4"} />
            <text x={padL - 8} y={padT + h * t + 4} textAnchor="end" fontSize="11.5" fill="var(--color-muted)" className="tabular-nums">
              {Math.round(top * (1 - t))}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % labelEvery === 0 || i === points.length - 1 ? (
            <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize="11.5" fill="var(--color-muted)">
              {p.label}
            </text>
          ) : null,
        )}
        {curPath && (
          <path d={`${curPath}L${padL + w},${base}L${padL},${base}Z`} fill={`url(#f${id})`} clipPath={`url(#c${id})`} />
        )}
        <path d={prevPath} fill="none" stroke="var(--color-muted)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
        <path d={curPath} fill="none" stroke={`url(#l${id})`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {active != null && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={padT} y2={base} stroke="var(--color-ink)" strokeOpacity="0.25" />
            {a?.prev != null && <circle cx={x(active)} cy={y(a.prev)} r="4.5" fill="var(--color-white)" stroke="var(--color-muted)" strokeWidth="2" />}
            {a?.cur != null && <circle cx={x(active)} cy={y(a.cur)} r="5" fill="var(--color-white)" stroke="var(--color-accent)" strokeWidth="2.5" />}
          </g>
        )}
      </svg>
      </div>
      {a && active != null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-ink px-3 py-2 text-[12.5px] text-on-ink shadow-[0_8px_24px_-8px_rgb(24_24_27/0.35)]"
          style={{ left: Math.min(width - 90, Math.max(90, x(active))), top: 8 }}
        >
          <p className="font-medium">{a.fullLabel}</p>
          <p className="tabular-nums">{curLabel}: {a.cur ?? "nothing recorded"}</p>
          <p className="tabular-nums opacity-70">{prevLabel}: {a.prev ?? "nothing recorded"}</p>
        </div>
      )}
      <table className="sr-only">
        <caption>{unit} per day</caption>
        <thead>
          <tr><th>Day</th><th>{curLabel}</th><th>{prevLabel}</th></tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.fullLabel}><td>{p.fullLabel}</td><td>{p.cur ?? "—"}</td><td>{p.prev ?? "—"}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
