"use client";

import type { ReactNode } from "react";
import { SIGNAL_LABEL } from "@/lib/priorities";
import type { Flag, Section } from "@/lib/types";

/**
 * The speaker's exact words, split into sections, with flagged phrases underlined in blue.
 * Each flag is a real button so the transcript can be navigated by keyboard.
 */
export function Transcript({
  sections,
  flags,
  activeId,
  focusMode,
  onOpen,
}: {
  sections: Section[];
  flags: Flag[];
  activeId: string | null;
  /** "Moments" filter: dim everything that isn't flagged. */
  focusMode: boolean;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-7">
      {sections.map((s, si) => {
        const mine = flags
          .filter((f) => f.sectionIndex === si)
          .sort((a, b) => a.start - b.start);
        const parts: ReactNode[] = [];
        let cursor = 0;
        for (const f of mine) {
          if (f.start < cursor) continue; // overlapping flag: shown in the rail only
          if (f.start > cursor) {
            parts.push(
              <span key={`t${cursor}`} className={focusMode ? "text-muted/70" : undefined}>
                {s.text.slice(cursor, f.start)}
              </span>,
            );
          }
          const active = activeId === f.id;
          parts.push(
            <button
              key={f.id}
              type="button"
              onClick={() => onOpen(f.id)}
              aria-label={`${SIGNAL_LABEL[f.signal]}: “${f.quote}”. Open moment.`}
              aria-expanded={active}
              data-flag={f.id}
              className={`inline rounded-[4px] px-[1px] text-left font-medium text-accent underline decoration-accent/50 decoration-2 underline-offset-[5px] transition-colors duration-150 hover:bg-accent-tint hover:decoration-accent ${
                active ? "bg-accent-tint decoration-accent" : ""
              }`}
            >
              {s.text.slice(f.start, f.end)}
            </button>,
          );
          cursor = f.end;
        }
        if (cursor < s.text.length) {
          parts.push(
            <span key={`t${cursor}`} className={focusMode ? "text-muted/70" : undefined}>
              {s.text.slice(cursor)}
            </span>,
          );
        }
        return (
          <section key={si} aria-labelledby={`sec-${si}`}>
            <h2 id={`sec-${si}`} className="text-[13px] font-medium text-muted">
              {s.label}
            </h2>
            <p className="mt-2 text-[17px] leading-[1.75] text-ink transition-colors duration-200">{parts}</p>
          </section>
        );
      })}
    </div>
  );
}
