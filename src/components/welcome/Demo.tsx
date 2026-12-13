"use client";

import { useMemo, useRef, useState } from "react";
import { formatDuration } from "@/lib/metrics";
import { buildSamples } from "@/lib/sample-data";
import { APPROACH_LABEL, PRIORITY_INFO } from "@/lib/priorities";
import type { Approach } from "@/lib/types";
import { Transcript } from "@/components/recap/Transcript";
import { SignalTag } from "@/components/recap/SignalTag";
import { sentenceAround } from "@/components/recap/MomentDrawer";
import { Shape, tintBg } from "@/components/Shape";
import { CheckIcon } from "@/components/icons";
import { AiGlyph } from "@/components/AiGlyph";

/**
 * The real recap, on the sample story, without saving anything. Click a highlight and the
 * panel beside it shows why it was flagged and three ways to say it.
 */
export function Demo() {
  const convo = useMemo(() => buildSamples()[0], []);
  const flags = convo.flags;
  const [activeId, setActiveId] = useState(flags[0]?.id ?? "");
  const [picked, setPicked] = useState<Record<string, Approach | undefined>>({});
  const flag = flags.find((f) => f.id === activeId) ?? flags[0];
  const index = flags.indexOf(flag);
  const panel = useRef<HTMLElement>(null);

  // On narrow screens the panel sits below the transcript, so bring it into view.
  function open(id: string) {
    setActiveId(id);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_400px]">
      <div className="glass rounded-[22px] border border-white/80 p-5 shadow-[var(--shadow-card)] md:p-7">
        <p className="text-[12.5px] font-medium text-muted">Sample · {formatDuration(convo.durationSec)} · your words, as you said them</p>
        <h3 className="mt-1 font-display text-[22px] leading-tight md:text-[26px]">{convo.title}</h3>
        <p className="mt-3 mb-6 text-[13px] text-muted">
          Click a highlight. Each one is tagged with what happened there.
        </p>
        <Transcript
          sections={convo.sections}
          flags={flags}
          activeId={activeId}
          focusMode={false}
          onOpen={open}
        />
      </div>

      {flag && (
        <section
          ref={panel}
          aria-live="polite"
          aria-label="Moment details"
          className="glass flex scroll-mt-4 flex-col self-start rounded-[22px] lg:sticky lg:top-6 border border-white/80 p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-muted">
              Moment {index + 1} of {flags.length}
            </p>
            <div className="flex gap-1">
              {flags.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  aria-label={`Moment ${i + 1}`}
                  aria-current={f.id === flag.id}
                  onClick={() => setActiveId(f.id)}
                  className="size-2.5 rounded-full bg-black/15 transition-colors aria-[current=true]:bg-ink"
                />
              ))}
            </div>
          </div>

          <div key={flag.id} className="fade-in">
            <div className="mt-4 rounded-[16px] border border-white bg-white/80 p-4 shadow-[var(--shadow-card)]">
              <h4 className="text-[15px] font-semibold">Why this was flagged</h4>
              <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px]">
                <SignalTag signal={flag.signal} size="md" />
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium"
                  style={{ background: tintBg(flag.priority) }}
                >
                  <Shape priority={flag.priority} size={14} />
                  {PRIORITY_INFO[flag.priority].label}
                </span>
              </p>
              <p className="mt-2.5 text-[14.5px] leading-relaxed">{flag.why}</p>
            </div>

            <h4 className="mt-5 text-[15px] font-semibold">What you said</h4>
            <blockquote className="mt-1.5 text-[14.5px] leading-relaxed text-muted">
              {(() => {
                const q = sentenceAround(convo.sections[flag.sectionIndex].text, flag.start, flag.end);
                return (
                  <>
                    “{q.pre}
                    <mark className="rounded-[3px] bg-accent-tint px-0.5 text-accent">{q.hit}</mark>
                    {q.post}”
                  </>
                );
              })()}
            </blockquote>

            <h4 className="mt-5 text-[15px] font-semibold">What your listener needed</h4>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{flag.missing}</p>

            <h4 className="mt-5 flex items-center gap-2 text-[15px] font-semibold">
              <AiGlyph kind="sphere" size={20} />
              Ways to say it, in your words
            </h4>
            <ul className="mt-3 flex flex-col gap-2.5">
              {flag.versions.map((v) => {
                const on = picked[flag.id] === v.approach;
                return (
                  <li
                    key={v.approach}
                    className={`rounded-[16px] border bg-white/85 p-3.5 transition-[border-color,box-shadow] duration-150 ${
                      on ? "border-accent shadow-[0_0_0_1px_var(--color-accent)]" : "border-white"
                    }`}
                  >
                    <p className="text-[12.5px] font-medium text-accent">{APPROACH_LABEL[v.approach]}</p>
                    <p className="mt-1 text-[14.5px] leading-relaxed">{v.text}</p>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked((p) => ({ ...p, [flag.id]: on ? undefined : v.approach }))}
                      className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                        on ? "bg-ink text-on-ink" : "border border-border bg-white hover:bg-bg"
                      }`}
                    >
                      Sounds like me
                      {on && <CheckIcon width={13} height={13} strokeWidth={2.25} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
