"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { PRIORITY_INFO, SIGNAL_INFO } from "@/lib/priorities";
import { SIGNALS, type Priority } from "@/lib/types";
import { useDismiss } from "@/lib/use-dismiss";
import { SignalTag } from "./SignalTag";

/** The "?" next to the transcript: every tag, with what it means in one line. */
function Legend() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, [wrap]);
  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-label="What the tags mean"
        aria-expanded={open}
        aria-controls="flag-legend"
        onClick={() => setOpen((o) => !o)}
        className="grid size-6 place-items-center rounded-full border border-border bg-white/70 text-[12px] font-semibold text-muted transition-colors hover:bg-white hover:text-ink aria-expanded:bg-ink aria-expanded:text-on-ink"
      >
        ?
      </button>
      {open && (
        <div
          id="flag-legend"
          role="dialog"
          aria-label="What the tags mean"
          className="fade-in absolute right-0 top-full z-30 mt-2 w-[min(340px,calc(100vw-40px))] rounded-[16px] border border-border bg-card p-4 shadow-drawer"
        >
          <p className="text-[13px] font-semibold">What the tags mean</p>
          <ul className="mt-3 flex flex-col gap-2.5">
            {SIGNALS.map((s) => (
              <li key={s} className="flex items-start gap-2.5">
                <SignalTag signal={s} className="mt-px w-[112px] justify-start" />
                <span className="text-[12.5px] leading-snug text-muted">{SIGNAL_INFO[s].meaning}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-border pt-3 text-[12px] text-muted">
            The blue underline is the exact words. Hover or focus one to see why.
          </p>
        </div>
      )}
    </div>
  );
}

/** "Flagged based on what you care about: …", with a way to change it and the tag legend. */
export function FlaggedFor({ priorities }: { priorities: Priority[] }) {
  return (
    <div className="mt-6 flex items-start justify-between gap-3">
      <p className="text-[13.5px] leading-relaxed text-muted">
        {priorities.length ? (
          <>
            Flagged based on what you care about:{" "}
            {priorities.map((p, i) => (
              <span key={p}>
                {i > 0 && <span aria-hidden> · </span>}
                <span className="font-medium text-ink">{PRIORITY_INFO[p].label}</span>
              </span>
            ))}
            .{" "}
          </>
        ) : (
          <>Nothing is flagged until you pick what you care about. </>
        )}
        <Link href="/settings#priorities" className="font-medium text-accent underline-offset-4 hover:underline">
          {priorities.length ? "Change" : "Pick priorities"}
        </Link>
      </p>
      <Legend />
    </div>
  );
}
