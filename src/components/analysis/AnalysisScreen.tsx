"use client";

import type { Stage } from "@/lib/progress";
import { AiGlyph } from "../AiGlyph";
import { CheckIcon } from "../icons";
import { GatherCanvas } from "./GatherCanvas";

export const ANALYSIS_STEPS = [
  "Transcribing your words",
  "Finding your stories",
  "Spotting moments to look at",
  "Writing better versions in your voice",
  "Updating your patterns",
] as const;

/** Which of the five steps a server stage belongs to. */
export function stepOf(stage: Stage) {
  switch (stage) {
    case "transcribing":
      return 0;
    case "reading":
    case "sections":
      return 1;
    case "moments":
      return 2;
    case "versions":
    case "finishing":
      return 3;
    case "patterns":
      return 4;
  }
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** One line of what's happening right now, from what the app actually knows. */
function detail(step: number, stories?: number, moments?: number) {
  const found = stories ? `Found ${plural(stories, "story", "stories")}` : "";
  const m = moments ? plural(moments, "moment", "moments") : "";
  switch (step) {
    case 0:
      return "Turning your recording into words";
    case 1:
      return found || "Reading what you said";
    case 2:
      return [found, m && `${m} so far`].filter(Boolean).join(" · ") || "Looking for where a listener might drift";
    case 3:
      return m ? `Three ways to say each of ${m}, in your words` : "Wrapping up";
    default:
      return "Saving and refreshing your patterns";
  }
}

/**
 * Shown in the main area while a conversation is analyzed: dots that gather into a wave as
 * each step finishes, and the five steps with their live status. `complete` shows every step
 * done, for the moment before the recap opens.
 */
export function AnalysisScreen({
  stage,
  stories,
  moments,
  complete = false,
}: {
  stage: Stage;
  stories?: number;
  moments?: number;
  complete?: boolean;
}) {
  const current = complete ? ANALYSIS_STEPS.length : stepOf(stage);
  const live = complete ? "Done. Opening your recap." : `${ANALYSIS_STEPS[Math.min(current, 4)]}. ${detail(current, stories, moments)}.`;
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-160px)] w-full max-w-[880px] items-center px-5 py-8 md:px-10">
      <section
        aria-labelledby="analysis-title"
        className="glass w-full overflow-hidden rounded-[28px] border border-white/80 shadow-[var(--shadow-drawer)]"
      >
        <div className="relative h-[190px] border-b border-border/70 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-iris-4)_25%,transparent),transparent)] md:h-[220px]">
          <GatherCanvas done={current} />
        </div>
        <div className="p-6 md:p-8">
          <h1 id="analysis-title" className="flex items-center gap-2.5 font-display text-[24px] leading-tight md:text-[28px]">
            <AiGlyph kind="sphere" size={30} thinking={!complete} />
            {complete ? "All done" : "Looking at what you said"}
          </h1>
          <p role="status" className="sr-only">{live}</p>
          <ol className="mt-6 flex flex-col gap-1">
            {ANALYSIS_STEPS.map((label, i) => {
              const state = i < current ? "done" : i === current ? "working" : "waiting";
              return (
                <li
                  key={label}
                  className={`flex items-start gap-3 rounded-[14px] px-3 py-2.5 transition-colors duration-300 ${
                    state === "working" ? "bg-accent-tint" : ""
                  }`}
                >
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center">
                    {state === "done" ? (
                      <span className="grid size-5 place-items-center rounded-full bg-ink text-on-ink">
                        <CheckIcon width={12} height={12} strokeWidth={2.5} />
                      </span>
                    ) : state === "working" ? (
                      <AiGlyph kind="sphere" size={22} thinking />
                    ) : (
                      <span className="size-4 rounded-full border-[1.5px] border-border" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] ${state === "waiting" ? "text-muted" : "font-medium"}`}>{label}</span>
                    {state === "working" && (
                      <span key={detail(i, stories, moments)} className="fade-in mt-0.5 block text-[13px] text-muted">
                        {detail(i, stories, moments)}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 shrink-0 text-[12px] text-muted">
                    {state === "done" ? "Done" : state === "working" ? "Working" : "Waiting"}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </div>
  );
}
