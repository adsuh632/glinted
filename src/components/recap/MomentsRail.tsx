"use client";

import { PRIORITY_INFO, SIGNAL_LABEL } from "@/lib/priorities";
import type { Flag, Section } from "@/lib/types";
import { Shape } from "../Shape";

export function momentTitle(f: Flag) {
  const q = f.quote.length > 26 ? `${f.quote.slice(0, 24).trimEnd()}…` : f.quote;
  return f.signal === "restart" || f.signal === "late-point"
    ? SIGNAL_LABEL[f.signal]
    : `${SIGNAL_LABEL[f.signal]}: “${q}”`;
}

export function MomentsRail({
  flags,
  sections,
  activeId,
  onOpen,
}: {
  flags: Flag[];
  sections: Section[];
  activeId: string | null;
  onOpen: (id: string) => void;
}) {
  if (flags.length === 0) return null;
  return (
    <section aria-labelledby="moments-title" className="glass rounded-card border border-white/80 p-5 shadow-[var(--shadow-card)]">
      <h2 id="moments-title" className="text-[15px] font-semibold">
        {flags.length} moment{flags.length === 1 ? "" : "s"} to look at
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {flags.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => onOpen(f.id)}
              aria-pressed={activeId === f.id}
              className={`flex h-full w-full flex-col items-start rounded-[14px] border p-3 text-left transition-colors duration-150 ${
                activeId === f.id
                  ? "border-accent bg-accent-tint/70"
                  : "border-border/80 bg-white/70 hover:bg-white"
              }`}
            >
              <span className="flex items-start gap-2 text-[14px] font-medium">
                <Shape priority={f.priority} size={16} className="mt-0.5" />
                {momentTitle(f)}
              </span>
              <span className="mt-1 text-[13px] text-muted">
                {sections[f.sectionIndex]?.label} · {PRIORITY_INFO[f.priority].label}
              </span>
              {f.picked && <span className="mt-2 text-[12px] font-medium text-accent">Picked a version ✓</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
