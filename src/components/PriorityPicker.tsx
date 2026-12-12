"use client";

import { PRIORITY_INFO } from "@/lib/priorities";
import { PRIORITIES, type Priority } from "@/lib/types";
import { CheckIcon } from "./icons";
import { PRIORITY_STYLE, Shape } from "./Shape";

export const MAX_PRIORITIES = 3;

/**
 * Selectable cards for 1–3 priorities. Each card is a toggle button (aria-pressed).
 * At the max, unpicked cards are disabled so the limit is obvious without an error.
 */
export function PriorityPicker({
  value,
  onChange,
  minOne = false,
}: {
  value: Priority[];
  onChange: (next: Priority[]) => void;
  /** Settings keeps at least one priority picked. */
  minOne?: boolean;
}) {
  const full = value.length >= MAX_PRIORITIES;

  function toggle(p: Priority) {
    if (value.includes(p)) {
      if (minOne && value.length === 1) return;
      onChange(value.filter((x) => x !== p));
    } else if (!full) {
      onChange([...value, p]);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {PRIORITIES.map((p) => {
        const on = value.includes(p);
        const order = value.indexOf(p) + 1;
        const disabled = (!on && full) || (on && minOne && value.length === 1);
        const info = PRIORITY_INFO[p];
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            aria-disabled={disabled || undefined}
            onClick={() => toggle(p)}
            title={
              !on && full
                ? `You can pick up to ${MAX_PRIORITIES}. Unpick one to swap.`
                : on && minOne && value.length === 1
                  ? "Keep at least one priority."
                  : undefined
            }
            className={`group relative flex min-h-[150px] flex-col items-start rounded-card border p-5 text-left transition-[border-color,box-shadow,opacity,background-color] duration-150 ease-[var(--ease-calm)] ${
              on
                ? "border-accent shadow-[0_0_0_1px_var(--color-accent),var(--shadow-card)]"
                : "glass border-white/80 shadow-[var(--shadow-card)] hover:bg-white"
            } ${!on && full ? "opacity-50" : ""}`}
            style={on ? { background: `linear-gradient(160deg, #fff 40%, ${PRIORITY_STYLE[p].tint})` } : undefined}
          >
            <span
              className="mb-3 grid size-11 place-items-center rounded-[14px] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105"
              style={{ background: PRIORITY_STYLE[p].tint }}
            >
              <Shape priority={p} size={24} />
            </span>
            <span className="absolute right-4 top-4">
              <span
                aria-hidden
                className={`grid size-[22px] shrink-0 place-items-center rounded-full border text-[12px] font-semibold transition-colors duration-150 ${
                  on ? "border-accent bg-accent text-white" : "border-border bg-white/70 text-transparent"
                }`}
              >
                {on ? order : <CheckIcon width={12} height={12} />}
              </span>
            </span>
            <span className="flex w-full items-start justify-between gap-3">
              <span className="text-[16px] font-semibold">{info.label}</span>
            </span>
            <span className="mt-2 text-[14px] leading-snug text-muted">{info.description}</span>
          </button>
        );
      })}
    </div>
  );
}
