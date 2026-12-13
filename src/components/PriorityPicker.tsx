"use client";

import { useEffect, useRef, useState } from "react";
import { PRIORITY_INFO } from "@/lib/priorities";
import { PRIORITIES, type Priority } from "@/lib/types";
import { Shape, tintBg } from "./Shape";

export const MAX_PRIORITIES = 3;
const NOTE_MS = 3000;

/**
 * Selectable cards for 1–3 priorities. Each card is a toggle button (aria-pressed); a picked
 * card takes the accent tint and border. Clicking a 4th explains the limit next to that card
 * and nudges it, instead of silently doing nothing.
 */
export function PriorityPicker({
  value,
  onChange,
  minOne = false,
  reasons,
}: {
  value: Priority[];
  onChange: (next: Priority[]) => void;
  /** Settings keeps at least one priority picked. */
  minOne?: boolean;
  /** One line under a card, e.g. "Because you said: they paint a picture." */
  reasons?: Partial<Record<Priority, string>>;
}) {
  const full = value.length >= MAX_PRIORITIES;
  const [note, setNote] = useState<{ p: Priority; text: string; n: number } | null>(null);
  const seq = useRef(0);
  const cards = useRef(new Map<Priority, HTMLButtonElement>());

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(t);
  }, [note]);

  function explain(p: Priority, text: string) {
    seq.current += 1;
    setNote({ p, text, n: seq.current });
    // One gentle nudge on the card that was clicked. Skipped with reduced motion.
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cards.current.get(p)?.animate(
        [0, -5, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 360, easing: "cubic-bezier(0.2, 0, 0, 1)" },
      );
    }
  }

  function toggle(p: Priority) {
    if (value.includes(p)) {
      if (minOne && value.length === 1) return explain(p, "Keep at least one. Pick another first, then unselect this.");
      setNote(null);
      onChange(value.filter((x) => x !== p));
    } else if (full) {
      explain(p, `You've already picked ${MAX_PRIORITIES}. Tap one to unselect it first.`);
    } else {
      setNote(null);
      onChange([...value, p]);
    }
  }

  return (
    <div>
      <p className="mb-3 text-[13px] text-muted" aria-live="polite">
        {value.length} of {MAX_PRIORITIES} selected
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PRIORITIES.map((p) => {
          const on = value.includes(p);
          const info = PRIORITY_INFO[p];
          const noted = note?.p === p;
          return (
            <div key={p} className="relative">
              <button
                ref={(el) => {
                  if (el) cards.current.set(p, el);
                  else cards.current.delete(p);
                }}
                type="button"
                aria-pressed={on}
                aria-describedby={noted ? `note-${p}` : undefined}
                onClick={() => toggle(p)}
                className={`group flex h-full min-h-[150px] w-full flex-col items-start rounded-card border p-5 text-left transition-[background-color,border-color,box-shadow,color] duration-150 ease-[var(--ease-calm)] ${
                  on
                    ? "border-accent bg-accent-tint text-[color-mix(in_oklab,var(--color-accent)_45%,var(--color-ink))] shadow-[0_0_0_1px_var(--color-accent)]"
                    : "border-border bg-card shadow-[var(--shadow-card)] hover:border-[color-mix(in_oklab,var(--color-accent)_35%,var(--color-border))]"
                }`}
              >
                <span
                  className="mb-3 grid size-11 place-items-center rounded-[14px] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105"
                  style={{ background: tintBg(p) }}
                >
                  <Shape priority={p} size={24} />
                </span>
                <span className="text-[16px] font-semibold">{info.label}</span>
                <span className={`mt-2 text-[14px] leading-snug ${on ? "opacity-85" : "text-muted"}`}>{info.description}</span>
                {reasons?.[p] && (
                  <span className={`mt-auto pt-3 text-[12.5px] font-medium leading-snug ${on ? "" : "text-muted"}`}>{reasons[p]}</span>
                )}
              </button>
              {noted && (
                <p
                  id={`note-${p}`}
                  role="status"
                  className="fade-in pointer-events-none absolute inset-x-3 -top-2 z-10 -translate-y-full rounded-[10px] bg-ink px-3 py-2 text-[13px] leading-snug text-on-ink shadow-[var(--shadow-drawer)]"
                >
                  {note.text}
                  <span aria-hidden className="absolute -bottom-1 left-6 size-2.5 rotate-45 bg-ink" />
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
