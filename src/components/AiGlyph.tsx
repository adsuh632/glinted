"use client";

import { useId } from "react";

/**
 * The "intelligence" mark from the moodboard: a soft glowing shape with a fine
 * dot-and-line network over it. Used wherever the AI is doing or saying something.
 *   flower: patterns (operational)
 *   cube:   insights and numbers (spatial)
 *   sphere: the assistant and live analysis
 */
export type GlyphKind = "flower" | "cube" | "sphere";

const NET: Record<GlyphKind, { dots: [number, number][]; lines: string }> = {
  flower: {
    dots: [[50, 50], [50, 18], [78, 34], [78, 66], [50, 82], [22, 66], [22, 34]],
    lines: "M50 50 50 18M50 50 78 34M50 50 78 66M50 50 50 82M50 50 22 66M50 50 22 34",
  },
  cube: {
    dots: [[50, 22], [76, 36], [76, 64], [50, 78], [24, 64], [24, 36], [50, 50], [63, 43], [37, 43], [50, 64]],
    lines: "M50 22 76 36 76 64 50 78 24 64 24 36ZM24 36 50 50 76 36M50 50 50 78",
  },
  sphere: {
    dots: [[50, 50], [50, 20], [50, 80], [24, 40], [76, 40], [28, 64], [72, 64], [38, 30], [62, 70]],
    lines: "M20 50a30 30 0 1 0 60 0a30 30 0 1 0-60 0M20 50c0 9 13 16 30 16s30-7 30-16M50 20c-10 6-14 18-14 30s4 24 14 30",
  },
};

function Body({ kind, fill }: { kind: GlyphKind; fill: string }) {
  if (kind === "flower")
    return (
      <g fill={fill}>
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <circle key={a} cx="50" cy="24" r="17" transform={`rotate(${a} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="22" />
      </g>
    );
  if (kind === "cube") return <path d="M50 8 88 29v42L50 92 12 71V29z" fill={fill} />;
  return <circle cx="50" cy="50" r="40" fill={fill} />;
}

export function AiGlyph({
  kind = "sphere",
  size = 28,
  thinking = false,
  className = "",
}: {
  kind?: GlyphKind;
  size?: number;
  /** Slowly turns and pulses while the AI is working. */
  thinking?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const net = NET[kind];
  const detail = size >= 22;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
      className={`shrink-0 overflow-visible ${thinking ? "glyph-think" : ""} ${className}`}
    >
      <defs>
        <radialGradient id={`a${id}`} cx="0.5" cy="0.5" r="0.5">
          {/* Pastel blue, lilac and warm yellow, the same in every palette: it marks the AI. */}
          <stop offset="0" stopColor="#fff1c2" />
          <stop offset="0.3" stopColor="#ffd98a" />
          <stop offset="0.65" stopColor="#c9b8ff" />
          <stop offset="1" stopColor="#9ec5ff" />
        </radialGradient>
        <filter id={`b${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={size > 40 ? 3 : 1.6} />
        </filter>
      </defs>
      <g filter={`url(#b${id})`} opacity="0.95">
        <Body kind={kind} fill={`url(#a${id})`} />
      </g>
      <Body kind={kind} fill="var(--color-white)" />
      <g opacity="0.85">
        <Body kind={kind} fill={`url(#a${id})`} />
      </g>
      {detail && (
        <g className="glyph-net" stroke="var(--color-ink)" strokeOpacity="0.55" strokeWidth={size > 40 ? 1 : 1.6} fill="none">
          <path d={net.lines} />
          {net.dots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={size > 40 ? 1.8 : 2.8} fill="var(--color-ink)" stroke="none" />
          ))}
        </g>
      )}
    </svg>
  );
}
