"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { momentsLabel } from "@/lib/flags";
import { CloseIcon } from "../icons";
import { useRecorder, type RecError } from "./RecorderProvider";

// Relative bar heights so the waveform looks like speech, not an equalizer.
const WEIGHTS = [0.35, 0.65, 1, 0.55, 0.9, 0.45, 0.8, 0.4, 0.6];
const MIN_H = 4;
const MAX_H = 18;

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
          className="w-[3px] rounded-full bg-white transition-[height] duration-75"
          style={{ height: MIN_H }}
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
  "pointer-events-auto flex items-center rounded-full bg-ink text-white shadow-[0_8px_24px_-8px_rgb(24_24_27/0.35)] transition-[width,height,padding] duration-200 ease-[var(--ease-calm)]";

const ctlBtn =
  "grid size-[26px] shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-white";

export function RecordingPill() {
  const { state, supported, start, stop, cancel, dismiss, openPaste } = useRecorder();
  const [paused, setPaused] = useState(false);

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
        ? "Finding your moments."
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
      className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p role="status" className="sr-only">{announce}</p>

      {state.kind === "idle" && (
        <button
          type="button"
          onClick={start}
          aria-label={supported === false ? "Paste a transcript" : "Start recording. Or hold Space."}
          className="group pointer-events-auto relative grid h-7 w-20 place-items-center rounded-full"
        >
          <span className="h-2 w-11 rounded-full bg-ink/80 transition-all duration-200 ease-[var(--ease-calm)] group-hover:h-2.5 group-hover:w-14 group-hover:bg-ink group-focus-visible:h-2.5 group-focus-visible:w-14" />
          <span className="pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-[12.5px] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            {supported === false ? "Paste a transcript" : "Click or hold Space to record"}
          </span>
        </button>
      )}

      {state.kind === "starting" && (
        <div className={`${pillBase} h-[38px] px-4`}>
          <span className="flex gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 animate-pulse rounded-full bg-white/70"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </span>
          <span className="sr-only">Starting microphone</span>
        </div>
      )}

      {state.kind === "listening" && (
        <div className={`group ${pillBase} h-[38px] gap-0 px-4 hover:h-[42px] hover:gap-3 hover:px-2 focus-within:h-[42px] focus-within:gap-3 focus-within:px-2 [@media(hover:none)]:h-[42px] [@media(hover:none)]:gap-3 [@media(hover:none)]:px-2`}>
          <button
            type="button"
            onClick={cancel}
            aria-label="Cancel recording"
            className={`${ctlBtn} w-0 overflow-hidden opacity-0 group-hover:w-[26px] group-hover:opacity-100 group-focus-within:w-[26px] group-focus-within:opacity-100 [@media(hover:none)]:w-[26px] [@media(hover:none)]:opacity-100`}
          >
            <CloseIcon width={12} height={12} strokeWidth={2.25} />
          </button>
          <Waveform />
          <button
            type="button"
            onClick={stop}
            aria-label="Stop and save"
            className={`${ctlBtn} w-0 overflow-hidden opacity-0 group-hover:w-[26px] group-hover:opacity-100 group-focus-within:w-[26px] group-focus-within:opacity-100 [@media(hover:none)]:w-[26px] [@media(hover:none)]:opacity-100`}
          >
            <span className="size-[9px] rounded-[2px] bg-white" />
          </button>
        </div>
      )}

      {state.kind === "processing" && (
        <div className={`${pillBase} h-[39px] gap-2.5 px-4 text-[14px]`}>
          <span className="size-3.5 animate-spin rounded-full border-2 border-white/25 border-t-white" aria-hidden />
          Finding your moments…
        </div>
      )}

      {state.kind === "saved" && (
        <div className={`${pillBase} h-[39px] gap-3 pl-4 pr-1.5 text-[14px]`}>
          <span>
            {state.analysisError ? (
              <>
                Saved · <span className="text-white/70">moments unavailable</span>
              </>
            ) : (
              <>Saved · {momentsLabel(state.moments)}</>
            )}
          </span>
          <Link
            href={`/conversations/${state.id}`}
            onClick={dismiss}
            className="rounded-full px-3 py-1 font-medium text-white underline-offset-4 transition-colors duration-150 hover:bg-white/10 hover:underline focus-visible:outline-white"
          >
            Open
          </Link>
        </div>
      )}

      {state.kind === "empty" && (
        <div className={`${pillBase} h-[39px] px-4 text-[14px]`}>Didn&apos;t catch anything</div>
      )}

      {state.kind === "error" && (
        <div
          role="alert"
          className="pointer-events-auto w-[min(420px,calc(100vw-32px))] rounded-[14px] bg-ink p-4 text-white shadow-[0_12px_32px_-8px_rgb(24_24_27/0.4)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium">{ERROR_COPY[state.error].title}</p>
              <p className="mt-1 text-[13px] leading-snug text-white/70">{ERROR_COPY[state.error].body}</p>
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
                className="rounded-[8px] bg-white px-3 py-1.5 text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-white/90"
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
                className="rounded-[8px] bg-white/10 px-3 py-1.5 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-white/20"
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
