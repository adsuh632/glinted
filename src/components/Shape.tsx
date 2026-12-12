"use client";

import { useId } from "react";
import type { Priority } from "@/lib/types";

/**
 * Each priority gets its own color and shape, so it's recognizable at a glance everywhere
 * it appears. Purely decorative: the priority's name is always shown as text too.
 */
export const PRIORITY_STYLE: Record<Priority, { from: string; to: string; tint: string; shape: ShapeName }> = {
  "get-to-the-point": { from: "#6F7CFF", to: "#B89BFF", tint: "#EEF0FF", shape: "arrow" },
  "setup-first": { from: "#5CC2FF", to: "#8AA2FF", tint: "#EAF6FF", shape: "stack" },
  "name-the-feeling": { from: "#FF8EC4", to: "#FFC09A", tint: "#FFF0F6", shape: "flower" },
  "fewer-crutch-words": { from: "#A98BFF", to: "#F09CFF", tint: "#F5EEFF", shape: "squircle" },
  "wider-vocabulary": { from: "#4FD1A8", to: "#9FDFFF", tint: "#EAFBF5", shape: "sparkle" },
  pace: { from: "#FFAD5C", to: "#FF8AA0", tint: "#FFF3EA", shape: "wave" },
};

/** A priority's soft background tint that also works in dark mode. */
export function tintBg(p: Priority, strength = 16) {
  const st = PRIORITY_STYLE[p];
  return `light-dark(${st.tint}, color-mix(in oklab, ${st.from} ${strength}%, transparent))`;
}

type ShapeName = "arrow" | "stack" | "flower" | "squircle" | "sparkle" | "wave" | "orb";

const PATHS: Record<Exclude<ShapeName, "flower" | "stack" | "orb">, string> = {
  arrow: "M5 4.5c0-1.6 1.8-2.6 3.1-1.7l11.2 7.5c1.2.8 1.2 2.6 0 3.4L8.1 21.2C6.8 22.1 5 21.1 5 19.5z",
  squircle: "M12 2.5c7.6 0 9.5 1.9 9.5 9.5s-1.9 9.5-9.5 9.5S2.5 19.6 2.5 12 4.4 2.5 12 2.5z",
  sparkle: "M12 1.8c.6 4.9 2.6 7.6 7.4 8.6.9.2.9 1.4 0 1.6-4.8 1-6.8 3.7-7.4 8.6-.1.9-1.3.9-1.4 0-.6-4.9-2.6-7.6-7.4-8.6-.9-.2-.9-1.4 0-1.6 4.8-1 6.8-3.7 7.4-8.6.1-.9 1.3-.9 1.4 0z",
  wave: "M2.5 12c2.4-5.3 5.4-5.3 7.8 0s5.4 5.3 7.8 0c.9-2 1.9-3.2 3.4-3.8v8.4c-1.5.6-2.5 1.8-3.4 3.8-2.4 5.3-5.4 5.3-7.8 0s-5.4-5.3-7.8 0z",
};

export function Shape({
  priority,
  size = 22,
  className = "",
}: {
  priority: Priority;
  size?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const st = PRIORITY_STYLE[priority];
  const fill = `url(#g${id})`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={st.from} />
          <stop offset="1" stopColor={st.to} />
        </linearGradient>
      </defs>
      {st.shape === "flower" ? (
        <g fill={fill}>
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cx="12" cy="6.6" rx="3.6" ry="5" transform={`rotate(${a} 12 12)`} />
          ))}
          <circle cx="12" cy="12" r="3.4" fill="var(--color-white)" opacity="0.55" />
        </g>
      ) : st.shape === "stack" ? (
        <g fill={fill}>
          <rect x="3" y="3" width="18" height="7.5" rx="3.75" opacity="0.55" />
          <rect x="3" y="13.5" width="18" height="7.5" rx="3.75" />
        </g>
      ) : (
        <path d={PATHS[st.shape as keyof typeof PATHS]} fill={fill} />
      )}
    </svg>
  );
}
