"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { estimateDurationSec } from "@/lib/pipeline";
import { formatDuration, words } from "@/lib/metrics";
import { Button } from "../ui";
import { CloseIcon } from "../icons";
import { useRecorder } from "./RecorderProvider";

/** Fallback when live transcription isn't available, or for a transcript from elsewhere. */
export function PasteDialog() {
  const { pasteOpen, closePaste, pasteReason, submitTranscript } = useRecorder();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [minutes, setMinutes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (pasteOpen && !d.open) d.showModal();
    if (!pasteOpen && d.open) d.close();
  }, [pasteOpen]);

  const wordCount = words(text).length;
  const estimate = estimateDurationSec(text);
  const mins = parseFloat(minutes);
  const durationSec = Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : estimate;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (wordCount < 5 || busy) return;
    setBusy(true);
    closePaste();
    const ok = await submitTranscript(text.trim(), durationSec);
    setBusy(false);
    if (ok) {
      setText("");
      setMinutes("");
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={closePaste}
      aria-labelledby="paste-title"
      className="m-auto w-[min(600px,calc(100vw-32px))] rounded-[14px] border border-border bg-card p-0 text-ink shadow-drawer backdrop:bg-[#0b0b10]/30 backdrop:backdrop-blur-[2px]"
    >
      <form onSubmit={submit} className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="paste-title" className="text-[20px] font-semibold">Paste a transcript</h2>
            <p className="mt-1 text-[14px] text-muted">
              {pasteReason === "unsupported"
                ? "Live transcription works in Chrome. In this browser, paste your side of the conversation instead."
                : "Paste your side of a conversation, unedited. Filler words and restarts are what we look for."}
            </p>
          </div>
          <button
            type="button"
            onClick={closePaste}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.05] hover:text-ink"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        <label htmlFor="paste-text" className="sr-only">Transcript</label>
        <textarea
          id="paste-text"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={9}
          placeholder="So okay, funny thing, you know, the bus just didn't come…"
          className="mt-5 w-full resize-y rounded-[10px] border border-border bg-bg px-4 py-3 text-[15px] leading-relaxed placeholder:text-muted"
        />

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <label htmlFor="paste-minutes" className="block text-[13px] text-muted">
              About how long was it? <span className="text-muted/80">(optional, in minutes)</span>
            </label>
            <input
              id="paste-minutes"
              type="number"
              inputMode="decimal"
              min="0.1"
              step="0.1"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder={wordCount ? (estimate / 60).toFixed(1) : "1.5"}
              className="mt-1.5 w-32 rounded-[10px] border border-border bg-card px-3 py-2 text-[14px] placeholder:text-muted"
            />
            <p className="mt-1.5 text-[12.5px] text-muted">
              {wordCount
                ? `${wordCount} words · ${formatDuration(durationSec)}${minutes ? "" : " estimated at a typical speaking pace"}`
                : "Used for pace. Leave it blank and we'll estimate."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={closePaste}>Cancel</Button>
            <Button type="submit" disabled={wordCount < 5 || busy}>Save</Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
