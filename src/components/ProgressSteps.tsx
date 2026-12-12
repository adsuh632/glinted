"use client";

import { STAGE_LABEL, STAGES, type Stage } from "@/lib/progress";

/**
 * Where the AI is after a recording: the current step in words, plus a dot per step
 * (done, current, to come). Steps come from the server as they really happen.
 */
export function stageText(stage: Stage, moments?: number) {
  if ((stage === "moments" || stage === "versions") && moments) {
    return `${STAGE_LABEL[stage]} · ${moments} so far`;
  }
  return STAGE_LABEL[stage];
}

export function StepDots({ stage, skipTranscribe = false, tone = "light" }: { stage: Stage; skipTranscribe?: boolean; tone?: "light" | "dark" }) {
  const steps: readonly Stage[] = skipTranscribe ? STAGES.filter((s) => s !== "transcribing") : STAGES;
  const at = steps.indexOf(stage);
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {steps.map((s, i) => (
        <span
          key={s}
          className={`h-1.5 rounded-full transition-all duration-300 ${i === at ? "w-4" : "w-1.5"}`}
          style={{
            background:
              i < at
                ? tone === "dark" ? "rgb(255 255 255 / 0.85)" : "var(--color-ink)"
                : i === at
                  ? "linear-gradient(90deg, var(--ring-1), var(--ring-3))"
                  : tone === "dark" ? "rgb(255 255 255 / 0.2)" : "color-mix(in oklab, var(--color-ink) 15%, transparent)",
          }}
        />
      ))}
    </span>
  );
}
