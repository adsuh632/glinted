"use client";

import { useEffect, useRef } from "react";
import { APPROACH_LABEL } from "@/lib/priorities";
import { updateConversation } from "@/lib/storage";
import { APPROACHES, type Approach, type Conversation, type Flag } from "@/lib/types";
import { CheckIcon, CloseIcon } from "../icons";
import { Shape, tintBg } from "../Shape";
import { SignalTag } from "./SignalTag";
import { AiGlyph } from "../AiGlyph";
import { PRIORITY_INFO } from "@/lib/priorities";

/** Order the three versions so the style the user picks most comes first. */
export function orderVersions(flag: Flag, preferred: Approach[]) {
  const rank = (a: Approach) => {
    const i = preferred.indexOf(a);
    return i < 0 ? preferred.length + APPROACHES.indexOf(a) : i;
  };
  return [...flag.versions].sort((a, b) => rank(a.approach) - rank(b.approach));
}

/** The full sentence around a flagged phrase, so the quote reads like the wireframe. */
export function sentenceAround(text: string, start: number, end: number) {
  const before = text.slice(0, start);
  const b = Math.max(before.lastIndexOf(". "), before.lastIndexOf("? "), before.lastIndexOf("! "));
  const s = b >= 0 ? b + 2 : 0;
  const rest = text.slice(end);
  const m = /[.?!](\s|$)/.exec(rest);
  const e = m ? end + m.index + 1 : text.length;
  return { pre: text.slice(s, start), hit: text.slice(start, end), post: text.slice(end, e) };
}

function Chevron({ dir }: { dir: "up" | "down" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d={dir === "up" ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MomentDrawer({
  conversation,
  flags,
  activeId,
  preferred,
  onSelect,
  onClose,
}: {
  conversation: Conversation;
  flags: Flag[];
  activeId: string;
  /** Approaches ordered by how often the user picks them. */
  preferred: Approach[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const index = flags.findIndex((f) => f.id === activeId);
  const flag = flags[index];
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus into the drawer when it opens or changes moment.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [activeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!flag) return null;

  function pick(a: Approach) {
    updateConversation(conversation.id, (c) => ({
      ...c,
      flags: c.flags.map((f) => (f.id === flag.id ? { ...f, picked: f.picked === a ? undefined : a } : f)),
    }));
  }

  const versions = orderVersions(flag, preferred);
  const favorite = preferred[0];

  return (
    <>
    {/* Mobile: dim the page behind the bottom sheet; tap to close. */}
    <div aria-hidden onClick={onClose} className="fade-in fixed inset-0 z-40 bg-[#0b0b10]/30 md:hidden" />
    <aside
      aria-label="Moment details"
      className="drawer-in glass fixed inset-x-0 bottom-0 z-50 flex max-md:[--glass-bg:#fff] max-md:backdrop-blur-none md:[--glass-bg:rgb(255_255_255/0.72)] max-h-[88dvh] flex-col rounded-t-[24px] border-t border-white/80 shadow-drawer md:inset-x-auto md:inset-y-0 md:right-0 md:z-30 md:max-h-none md:w-[480px] md:rounded-none md:border-l md:border-t-0"
    >
      <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-black/15 md:hidden" />
      <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3 md:px-6 md:py-4">
        <h2 ref={headingRef} tabIndex={-1} className="text-[13px] font-medium text-muted outline-none">
          Moment {index + 1} of {flags.length}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous moment"
            disabled={index === 0}
            onClick={() => onSelect(flags[index - 1].id)}
            className="grid size-8 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink disabled:opacity-30"
          >
            <Chevron dir="up" />
          </button>
          <button
            type="button"
            aria-label="Next moment"
            disabled={index === flags.length - 1}
            onClick={() => onSelect(flags[index + 1].id)}
            className="grid size-8 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink disabled:opacity-30"
          >
            <Chevron dir="down" />
          </button>
          <button
            type="button"
            aria-label="Close moment"
            onClick={onClose}
            className="ml-1 grid size-8 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>
      </div>

      <div key={flag.id} className="fade-in flex-1 overflow-y-auto px-5 pb-10 pt-5 md:px-6 md:pb-28">
        <section aria-labelledby="why-title" className="rounded-[16px] border border-white bg-white/80 p-4 shadow-[var(--shadow-card)]">
          <h3 id="why-title" className="text-[15px] font-semibold">Why this was flagged</h3>
          <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <SignalTag signal={flag.signal} size="md" />
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-ink"
              style={{ background: tintBg(flag.priority) }}
            >
              <Shape priority={flag.priority} size={14} />
              {PRIORITY_INFO[flag.priority].label}
            </span>
          </p>
          <p className="mt-2.5 text-[14.5px] leading-relaxed">{flag.why}</p>
        </section>

        <figure className="mt-5">
          <figcaption className="text-[15px] font-semibold">What you said</figcaption>
          <blockquote className="mt-1.5 text-[15px] leading-relaxed text-muted">
            {(() => {
              const t = conversation.sections[flag.sectionIndex]?.text ?? flag.quote;
              const q = sentenceAround(t, flag.start, flag.end);
              return (
                <>
                  “{q.pre}
                  <mark className="rounded-[3px] bg-accent-tint px-0.5 text-accent">{q.hit}</mark>
                  {q.post}”
                </>
              );
            })()}
          </blockquote>
          <p className="mt-1.5 text-[12.5px] text-muted">{conversation.sections[flag.sectionIndex]?.label}</p>
        </figure>

        <h3 className="mt-5 text-[15px] font-semibold">What your listener needed</h3>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{flag.missing}</p>

        <h3 className="mt-6 flex items-center gap-2 text-[15px] font-semibold">
          <AiGlyph kind="sphere" size={20} />
          Ways to say it, in your words
        </h3>
        <ul className="mt-3 flex flex-col gap-3">
          {versions.map((v) => {
            const on = flag.picked === v.approach;
            return (
              <li
                key={v.approach}
                className={`rounded-[16px] border bg-white/85 p-4 transition-[border-color,box-shadow] duration-150 ${
                  on ? "border-accent shadow-[0_0_0_1px_var(--color-accent),var(--shadow-card)]" : "border-white shadow-[var(--shadow-card)]"
                }`}
              >
                <p className="flex items-center gap-2 text-[13px] font-medium text-accent">
                  {APPROACH_LABEL[v.approach]}
                  {v.approach === favorite && (
                    <span className="rounded-full bg-accent-tint px-2 py-0.5 text-[11.5px] font-medium">
                      Your usual style
                    </span>
                  )}
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed">{v.text}</p>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(v.approach)}
                  className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors duration-150 ${
                    on ? "bg-ink text-on-ink hover:bg-ink/90" : "border border-border bg-white hover:bg-bg"
                  }`}
                >
                  Sounds like me
                  {on && <CheckIcon width={14} height={14} strokeWidth={2.25} />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[12.5px] text-muted">
          Your picks are saved on this device and help future suggestions sound more like you.
        </p>
      </div>
    </aside>
    </>
  );
}
