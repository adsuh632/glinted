"use client";

import type { ReactNode } from "react";
import { SIGNAL_LABEL } from "@/lib/priorities";
import type { Flag, Section } from "@/lib/types";
import { SignalTag } from "./SignalTag";

/** Section-local range of the words playing right now. */
export type PlayingRange = { section: number; start: number; end: number };

const PLAYING = "rounded-[3px] bg-[color-mix(in_oklab,var(--color-iris-2)_38%,transparent)] transition-colors duration-300";

/** Plain text, with the part that's playing softly highlighted. */
function plain(text: string, from: number, ranges: PlayingRange[], dim: boolean, key: string): ReactNode[] {
  const cls = dim ? "text-muted/70" : undefined;
  const to = from + text.length;
  const hits = ranges.filter((r) => r.end > from && r.start < to);
  if (!hits.length) return [<span key={key} className={cls}>{text}</span>];
  const out: ReactNode[] = [];
  let cur = from;
  for (const r of hits) {
    const s = Math.max(r.start, from);
    const e = Math.min(r.end, to);
    if (s > cur) out.push(<span key={`${key}-${cur}`} className={cls}>{text.slice(cur - from, s - from)}</span>);
    out.push(
      <span key={`${key}-p${s}`} className={`${PLAYING} ${cls ?? ""}`} data-playing>
        {text.slice(s - from, e - from)}
      </span>,
    );
    cur = e;
  }
  if (cur < to) out.push(<span key={`${key}-${cur}`} className={cls}>{text.slice(cur - from)}</span>);
  return out;
}

/**
 * The speaker's exact words, split into sections, with flagged phrases underlined in blue.
 * Each flag carries a tag naming the signal, and explains itself in one sentence on hover
 * or keyboard focus. Each flag is a real button so the transcript can be navigated by keyboard.
 */
export function Transcript({
  sections,
  flags,
  activeId,
  focusMode,
  onOpen,
  playing = [],
}: {
  sections: Section[];
  flags: Flag[];
  activeId: string | null;
  /** "Moments" filter: dim everything that isn't flagged. */
  focusMode: boolean;
  onOpen: (id: string) => void;
  playing?: PlayingRange[];
}) {
  return (
    <div className="flex flex-col gap-7">
      {sections.map((s, si) => {
        const here = playing.filter((p) => p.section === si);
        const mine = flags
          .filter((f) => f.sectionIndex === si)
          .sort((a, b) => a.start - b.start);
        const parts: ReactNode[] = [];
        let cursor = 0;
        for (const f of mine) {
          if (f.start < cursor) continue; // overlapping flag: shown in the rail only
          if (f.start > cursor) parts.push(...plain(s.text.slice(cursor, f.start), cursor, here, focusMode, `t${cursor}`));
          const active = activeId === f.id;
          const isPlaying = here.some((r) => r.end > f.start && r.start < f.end);
          const tip = `tip-${f.id}`;
          parts.push(
            <button
              key={f.id}
              type="button"
              onClick={() => onOpen(f.id)}
              aria-label={`${SIGNAL_LABEL[f.signal]}: “${f.quote}”. Open moment.`}
              aria-describedby={tip}
              aria-expanded={active}
              data-flag={f.id}
              className={`group relative inline rounded-[4px] px-[1px] text-left font-medium text-accent transition-colors duration-150 hover:bg-accent-tint ${
                active ? "bg-accent-tint" : ""
              } ${isPlaying && !active ? PLAYING : ""}`}
            >
              <SignalTag signal={f.signal} className="pointer-events-none absolute bottom-full left-0 translate-y-[7px] select-none" />
              <span
                className={`underline decoration-2 underline-offset-[5px] transition-colors duration-150 group-hover:decoration-accent ${
                  active ? "decoration-accent" : "decoration-accent/50"
                }`}
              >
                {s.text.slice(f.start, f.end)}
              </span>
              <span
                role="tooltip"
                id={tip}
                className="pointer-events-none invisible absolute bottom-full left-0 z-20 mb-6 w-max max-w-[min(300px,80vw)] translate-y-1 rounded-[10px] bg-ink px-3 py-2 text-[13px] font-normal leading-snug text-on-ink opacity-0 shadow-[0_8px_24px_-8px_rgb(24_24_27/0.4)] transition-[opacity,transform] duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
              >
                {f.why}
              </span>
            </button>,
          );
          cursor = f.end;
        }
        if (cursor < s.text.length) parts.push(...plain(s.text.slice(cursor), cursor, here, focusMode, `t${cursor}`));
        return (
          <section key={si} aria-labelledby={`sec-${si}`}>
            <h2 id={`sec-${si}`} className="text-[13px] font-medium text-muted">
              {s.label}
            </h2>
            <p className="mt-5 text-[17px] leading-[2.45] text-ink transition-colors duration-200">{parts}</p>
          </section>
        );
      })}
    </div>
  );
}
