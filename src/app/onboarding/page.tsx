"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { APP_NAME } from "@/lib/brand";
import { Q1, Q2, Q3, reasonsFrom, tally, type Option } from "@/lib/onboarding";
import { getSettings, saveSettings } from "@/lib/storage";
import type { OnboardingAnswers, Priority, ProgressStyle } from "@/lib/types";
import { MAX_PRIORITIES, PriorityPicker } from "@/components/PriorityPicker";
import { Button, Orb } from "@/components/ui";
import { LockIcon } from "@/components/icons";
import { ChangeHighlight } from "@/components/ChangeHighlight";

const STEPS = 4; // three questions, then "Here's what Glinted will listen for"

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

/** A selectable answer card. Picked cards take the accent tint, the same as the priority picker. */
function AnswerCard({ on, onClick, title, body }: { on: boolean; onClick: () => void; title: string; body?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex min-h-[88px] w-full flex-col items-start justify-center rounded-card border p-5 text-left transition-[background-color,border-color,box-shadow,color] duration-150 ease-[var(--ease-calm)] ${
        on
          ? "border-accent bg-accent-tint text-[color-mix(in_oklab,var(--color-accent)_45%,var(--color-ink))] shadow-[0_0_0_1px_var(--color-accent)]"
          : "border-border bg-card shadow-[var(--shadow-card)] hover:border-[color-mix(in_oklab,var(--color-accent)_35%,var(--color-border))]"
      }`}
    >
      <span className="text-[16px] font-semibold leading-snug">{title}</span>
      {body && <span className={`mt-1.5 text-[14px] leading-snug ${on ? "opacity-85" : "text-muted"}`}>{body}</span>}
    </button>
  );
}

function Onboarding() {
  const router = useRouter();
  const redo = useSearchParams().get("redo") === "1";
  // "Change my answers" starts from what was saved; a new user starts blank.
  const [initial] = useState(() => (redo ? getSettings() : null));
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>(initial?.answers ?? { q1: [], q2: [] });
  const [progress, setProgress] = useState<ProgressStyle>(initial?.progressStyle ?? "bests");
  const [picked, setPicked] = useState<Priority[]>([]);
  const [name, setName] = useState(initial?.name ?? "");
  const [error, setError] = useState(false);

  function toggle(q: "q1" | "q2", id: string) {
    setAnswers((a) => ({ ...a, [q]: a[q].includes(id) ? a[q].filter((x) => x !== id) : [...a[q], id] }));
  }

  function next() {
    if (step === 2) {
      // Tally the answers and pre-select the top 1–3. Still editable on the next screen.
      setPicked(tally(answers).slice(0, MAX_PRIORITIES).map((t) => t.priority));
    }
    setStep((s) => Math.min(STEPS - 1, s + 1));
  }

  function save() {
    const ok = saveSettings({
      onboarded: true,
      priorities: picked,
      answers,
      progressStyle: progress,
      name: name.trim().slice(0, 40),
    });
    if (!ok) return setError(true);
    router.replace(redo ? "/settings" : "/");
  }

  const question = step === 0 ? Q1 : step === 1 ? Q2 : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[960px] flex-col px-6 py-8 sm:px-10">
      <div className="flex items-center justify-between gap-4">
        <Link href={redo ? "/settings" : "/welcome"} className="flex items-center gap-2.5 self-start">
          <span aria-hidden className="orb inline-block size-6" />
          <span className="font-display text-[19px] leading-none">{APP_NAME}</span>
        </Link>
        <ChangeHighlight label="New: progress dots for the onboarding questions" inline>
          <ol className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${STEPS}`}>
            {Array.from({ length: STEPS }, (_, i) => (
              <li
                key={i}
                aria-current={i === step ? "step" : undefined}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  i === step ? "w-6 bg-accent" : i < step ? "w-1.5 bg-accent/60" : "w-1.5 bg-black/[0.12]"
                }`}
              />
            ))}
          </ol>
        </ChangeHighlight>
      </div>

      <div className="my-auto py-12">
        {question && (
          <ChangeHighlight label={`New: onboarding question ${step + 1} of 3`}>
            <section key={question.id} className="fade-in">
              <p className="text-[13px] font-medium text-accent">Question {step + 1} of 3</p>
              <h1 className="mt-2 max-w-[720px] font-display text-[30px] leading-[1.12] sm:text-[38px]">{question.title}</h1>
              <p className="mt-3 text-[15px] text-muted">{question.hint}</p>
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(question.options as Option[]).map((o) => (
                  <AnswerCard
                    key={o.id}
                    on={answers[question.id].includes(o.id)}
                    onClick={() => toggle(question.id, o.id)}
                    title={o.label}
                  />
                ))}
              </div>
            </section>
          </ChangeHighlight>
        )}

        {step === 2 && (
          <ChangeHighlight label="New: onboarding question 3, how progress should feel">
            <section className="fade-in">
              <p className="text-[13px] font-medium text-accent">Question 3 of 3</p>
              <h1 className="mt-2 font-display text-[30px] leading-[1.12] sm:text-[38px]">{Q3.title}</h1>
              <p className="mt-3 text-[15px] text-muted">{Q3.hint}</p>
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3" role="radiogroup" aria-label={Q3.title}>
                {Q3.options.map((o) => (
                  <AnswerCard key={o.id} on={progress === o.id} onClick={() => setProgress(o.id)} title={o.label} body={o.body} />
                ))}
              </div>
            </section>
          </ChangeHighlight>
        )}

        {step === 3 && (
          <ChangeHighlight label="New: “Here's what Glinted will listen for” result screen">
            <section className="fade-in">
              <Orb size={64} />
              <p className="mt-6 text-[13px] font-medium text-accent">Based on your answers</p>
              <h1 className="mt-2 font-display text-[30px] leading-[1.12] sm:text-[38px]">Here&apos;s what {APP_NAME} will listen for.</h1>
              <p className="mt-3 max-w-[600px] text-[15px] text-muted">
                {picked.length
                  ? "We picked these from what you said. Change them if they don't feel right. Your first pick sets your weekly focus."
                  : "Pick 1–3 things you care about. Your first pick sets your weekly focus."}
              </p>
              <div className="mt-8">
                <PriorityPicker value={picked} onChange={setPicked} reasons={reasonsFrom(answers)} />
              </div>
              <div className="mt-8 max-w-[320px]">
                <label htmlFor="onb-name" className="text-[13px] font-medium">
                  What should we call you? <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="onb-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your first name"
                  maxLength={40}
                  autoComplete="given-name"
                  className="mt-1.5 w-full rounded-[12px] border border-border bg-card px-3 py-2 text-[14px] placeholder:text-muted"
                />
              </div>
            </section>
          </ChangeHighlight>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          {step > 0 ? (
            <Button variant="secondary" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < STEPS - 1 ? (
            <Button onClick={next} className="px-6 py-2.5">
              {question && answers[question.id].length === 0 ? "Skip" : "Next"}
            </Button>
          ) : (
            <Button onClick={save} disabled={picked.length === 0} className="px-6 py-2.5">
              Continue
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-4 text-[14px] text-warning">
            Couldn&apos;t save on this device. Private browsing can block storage. Try a regular window.
          </p>
        )}
      </div>

      <p className="flex items-center gap-2 text-[13px] text-muted">
        <LockIcon width={14} height={14} />
        Your conversations and their audio are saved only on this device. Transcripts are sent to
        AI for analysis and aren&apos;t stored there.
      </p>
    </div>
  );
}
