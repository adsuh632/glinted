"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { momentsLabel } from "@/lib/flags";
import { CloseIcon } from "../icons";
import { useRecorder, type RecError } from "./RecorderProvider";
import { useDrawerOpen } from "@/lib/ui-store";
import { AiGlyph } from "../AiGlyph";
import { StepDots, stageText } from "../ProgressSteps";

// Relative bar heights so the waveform looks like speech, not an equalizer.
const WEIGHTS = [0.35, 0.65, 1, 0.55, 0.9, 0.45, 0.8, 0.4, 0.6];
const MIN_H = 4;
// The waveform runs through the iridescent palette, periwinkle to blush to sky.
const BAR_COLORS = ["#8E9BFF", "#A99BFF", "#C39BFF", "#E59BF0", "#FF9DCB", "#FFB3B0", "#FFC9A0", "#9FD4FF", "#7FC4FF"];
const MAX_H = 18;

/** A small orb that swells with your voice. */
function LevelOrb() {
  const { subscribeLevel } = useRecorder();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      subscribeLevel((level) => {
        if (ref.current) ref.current.style.transform = `scale(${0.85 + Math.min(1, level * 1.4) * 0.35})`;
      }),
    [subscribeLevel],
  );
  return <span ref={ref} aria-hidden className="orb size-7 transition-transform duration-75 group-hover:hidden group-focus-within:hidden [@media(hover:none)]:hidden" />;
}

function Waveform() {
  const { subscribeLevel } = useRecorder();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    let t = 0;
    return subscribeLevel((level) => {
      t += 1;
      bars.current.forEach((el, i) => {
        if (!el) return;
        // A little per-bar wobble so it moves like a voice, scaled by real mic volume.
        const wobble = 0.75 + 0.25 * Math.sin(t / 5 + i * 1.7);
        const h = MIN_H + (MAX_H - MIN_H) * Math.min(1, level * WEIGHTS[i] * wobble * 1.6);
        el.style.height = `${h}px`;
      });
    });
  }, [subscribeLevel]);

  return (
    <span aria-hidden className="flex h-[18px] items-center gap-[3px]">
      {WEIGHTS.map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            bars.current[i] = el;
          }}
          className="w-[3px] rounded-full transition-[height] duration-75"
          style={{ height: MIN_H, background: BAR_COLORS[i] }}
        />
      ))}
    </span>
  );
}

const ERROR_COPY: Record<RecError, { title: string; body: string; paste: boolean }> = {
  "mic-denied": {
    title: "Microphone access is blocked",
    body: "Click the icon at the left of the address bar, allow the microphone, then try again.",
    paste: true,
  },
  "no-mic": {
    title: "No microphone found",
    body: "Plug one in or check your system sound settings, then try again.",
    paste: true,
  },
  network: {
    title: "Live transcription couldn't connect",
    body: "Chrome's speech service needs an internet connection. You can paste a transcript instead.",
    paste: true,
  },
  unsupported: {
    title: "Live transcription works in Chrome",
    body: "This browser doesn't support it. You can paste a transcript instead.",
    paste: true,
  },
  storage: {
    title: "Couldn't save on this device",
    body: "Private browsing or a full disk can block storage. Try a regular window.",
    paste: false,
  },
  analysis: {
    title: "Couldn't find your moments",
    body: "The analysis didn't come back. Your words are safe. Try again in a moment.",
    paste: false,
  },
};

const pillBase =
  "pill-ring pill-glow pointer-events-auto flex items-center rounded-full bg-pill text-[#fff] transition-[width,height,padding,transform] duration-200 ease-[var(--ease-calm)]";

const ctlBtn =
  "grid size-[26px] shrink-0 place-items-center rounded-full bg-[#fff]/10 text-[#fff] transition-colors duration-150 hover:bg-[#fff]/20 focus-visible:outline-[#fff]";

export function RecordingPill() {
  // On phones the moment sheet covers the bottom of the screen, so the pill steps aside.
  const drawerOpen = useDrawerOpen();
  const { state, supported, start, stop, cancel, dismiss, openPaste, serverStt } = useRecorder();
  const [paused, setPaused] = useState(false);
  // Ask glinted has its own composer at the bottom; the idle pill steps aside there.
  const onAsk = usePathname().startsWith("/ask");

  // "Saved" and "Didn't catch anything" step back to idle on their own, unless
  // the pointer or keyboard focus is on them (so nobody gets cut off mid-read).
  useEffect(() => {
    if ((state.kind !== "saved" && state.kind !== "empty") || paused) return;
    const t = setTimeout(dismiss, 3000);
    return () => clearTimeout(t);
  }, [state, paused, dismiss]);

  const announce =
    state.kind === "listening"
      ? "Listening. Press Space or the stop button to finish."
      : state.kind === "processing"
        ? `${stageText(state.stage, state.moments)}.`
        : state.kind === "saved"
          ? state.analysisError
            ? "Your words are saved, but we couldn't find your moments."
            : `Saved. ${momentsLabel(state.moments)}.`
          : state.kind === "empty"
            ? "Didn't catch anything."
            : state.kind === "error"
              ? ERROR_COPY[state.error].title
              : "";

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex justify-center md:bottom-6 ${drawerOpen ? "max-md:hidden" : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p role="status" className="sr-only">{announce}</p>

      {state.kind === "idle" && !onAsk && (
        <button
          type="button"
          onClick={start}
          aria-label={supported === false ? "Paste a transcript" : "Start recording. Or hold Space."}
          className={`group ${pillBase} pill-breathe h-11 gap-2.5 pl-2 pr-3 hover:-translate-y-0.5`}
        >
          <span className="orb orb-drift size-7" aria-hidden />
          <span className="text-[14px] font-medium">{supported === false ? "Paste a transcript" : "Record"}</span>
          {supported !== false && (
            <kbd className="hidden rounded-[6px] md:inline bg-[#fff]/15 px-1.5 py-0.5 font-sans text-[11px] text-[#fff]/80">Space</kbd>
          )}
        </button>
      )}

      {state.kind === "starting" && (
        <div className={`${pillBase} pill-ring-fast h-11 px-5`}>
          <span className="flex gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 animate-pulse rounded-full bg-[#fff]/70"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </span>
          <span className="sr-only">Starting microphone</span>
        </div>
      )}

      {state.kind === "listening" && (
        <div className={`group ${pillBase} pill-ring-fast h-11 gap-2 pl-2 pr-4 hover:h-11 hover:gap-3 hover:px-2 focus-within:h-[42px] focus-within:gap-3 focus-within:px-2 [@media(hover:none)]:h-[42px] [@media(hover:none)]:gap-3 [@media(hover:none)]:px-2`}>
          <button
            type="button"
            onClick={cancel}
            aria-label="Cancel recording"
            className={`${ctlBtn} w-0 overflow-hidden opacity-0 group-hover:w-[26px] group-hover:opacity-100 group-focus-within:w-[26px] group-focus-within:opacity-100 [@media(hover:none)]:w-[26px] [@media(hover:none)]:opacity-100`}
          >
            <CloseIcon width={12} height={12} strokeWidth={2.25} />
          </button>
          <LevelOrb />
          <Waveform />
          <button
            type="button"
            onClick={stop}
            aria-label="Stop and save"
            className={`${ctlBtn} w-0 overflow-hidden opacity-0 group-hover:w-[26px] group-hover:opacity-100 group-focus-within:w-[26px] group-focus-within:opacity-100 [@media(hover:none)]:w-[26px] [@media(hover:none)]:opacity-100`}
          >
            <span className="size-[9px] rounded-[2px] bg-[#fff]" />
          </button>
        </div>
      )}

      {state.kind === "processing" && (
        <div className={`${pillBase} pill-ring-fast h-12 gap-3 pl-2 pr-5 text-[14px]`}>
          <span className="grid size-8 place-items-center rounded-full bg-[#fff]">
            <AiGlyph kind="sphere" size={26} thinking />
          </span>
          <span className="flex flex-col gap-1">
            <span key={state.stage} className="fade-in leading-none">{stageText(state.stage, state.moments)}</span>
            <StepDots stage={state.stage} skipTranscribe={!serverStt} tone="dark" />
          </span>
        </div>
      )}

      {state.kind === "saved" && (
        <div className={`${pillBase} h-11 gap-3 pl-2 pr-1.5 text-[14px]`}>
          <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#6F7CFF] to-[#FF8EC4]" aria-hidden>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </span>
          <span>
            {state.analysisError ? (
              <>
                Saved · <span className="text-[#fff]/70">moments unavailable</span>
              </>
            ) : (
              <>Saved · {momentsLabel(state.moments)}</>
            )}
          </span>
          <Link
            href={`/conversations/${state.id}`}
            onClick={dismiss}
            className="rounded-full px-3 py-1 font-medium text-[#fff] underline-offset-4 transition-colors duration-150 hover:bg-[#fff]/10 hover:underline focus-visible:outline-[#fff]"
          >
            Open
          </Link>
        </div>
      )}

      {state.kind === "empty" && (
        <div className={`${pillBase} h-11 px-5 text-[14px]`}>Didn&apos;t catch anything</div>
      )}

      {state.kind === "error" && (
        <div
          role="alert"
          className="pointer-events-auto w-[min(420px,calc(100vw-32px))] rounded-[14px] bg-pill p-4 text-[#fff] shadow-[0_12px_32px_-8px_rgb(24_24_27/0.4)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium">{ERROR_COPY[state.error].title}</p>
              <p className="mt-1 text-[13px] leading-snug text-[#fff]/70">{ERROR_COPY[state.error].body}</p>
            </div>
            <button type="button" onClick={dismiss} aria-label="Dismiss" className={ctlBtn}>
              <CloseIcon width={12} height={12} strokeWidth={2.25} />
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            {state.error !== "unsupported" && state.error !== "storage" && (
              <button
                type="button"
                onClick={start}
                className="rounded-[8px] bg-[#fff] px-3 py-1.5 text-[13px] font-medium text-[#15151b] transition-colors duration-150 hover:bg-[#fff]/90"
              >
                Try again
              </button>
            )}
            {ERROR_COPY[state.error].paste && (
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  openPaste();
                }}
                className="rounded-[8px] bg-[#fff]/10 px-3 py-1.5 text-[13px] font-medium text-[#fff] transition-colors duration-150 hover:bg-[#fff]/20"
              >
                Paste a transcript
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
