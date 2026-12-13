"use client";

import { useEffect, useRef, useState } from "react";
import { removeVoiceSample, saveVoiceSample, VOICE_PROMPT } from "@/lib/voice";
import { Button } from "@/components/ui";

const MAX_SEC = 12;
const MIN_SEC = 5;

type State = { kind: "idle" } | { kind: "recording"; left: number } | { kind: "saving" } | { kind: "error"; text: string };

/**
 * "Teach Glinted your voice": read one sentence aloud. The sample stays in this browser and is
 * placed ahead of each recording when it's transcribed, so your side is picked out by your
 * voice instead of by who talked most.
 */
export function VoiceSection({ enrolledAt, serverReady }: { enrolledAt: number; serverReady: boolean | null }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; started: number; timer: ReturnType<typeof setInterval> } | null>(null);

  useEffect(
    () => () => {
      const r = rec.current;
      if (!r) return;
      clearInterval(r.timer);
      r.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const r = rec.current;
        rec.current = null;
        const sec = r ? (Date.now() - r.started) / 1000 : 0;
        if (sec < MIN_SEC) return setState({ kind: "error", text: `That was a bit short. Read the whole sentence (at least ${MIN_SEC} seconds).` });
        setState({ kind: "saving" });
        const ok = await saveVoiceSample(new Blob(chunks, { type: mr.mimeType || "audio/webm" }), sec);
        setState(ok ? { kind: "idle" } : { kind: "error", text: "Couldn't save it in this browser. Private browsing can block storage." });
      };
      const started = Date.now();
      const timer = setInterval(() => {
        const left = Math.max(0, MAX_SEC - Math.floor((Date.now() - started) / 1000));
        setState({ kind: "recording", left });
        if (left === 0) stop();
      }, 250);
      rec.current = { mr, stream, started, timer };
      mr.start(500);
      setState({ kind: "recording", left: MAX_SEC });
    } catch {
      setState({ kind: "error", text: "Glinted couldn't use the microphone. Allow it in your browser's site settings, then try again." });
    }
  }

  function stop() {
    const r = rec.current;
    if (!r) return;
    clearInterval(r.timer);
    if (r.mr.state !== "inactive") r.mr.stop();
  }

  const recording = state.kind === "recording";

  return (
    <div>
      <p className="rounded-[14px] bg-black/[0.03] px-4 py-3 text-[15px] leading-relaxed">“{VOICE_PROMPT}”</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {recording ? (
          <Button onClick={stop}>Stop ({state.left}s)</Button>
        ) : (
          <Button variant={enrolledAt ? "secondary" : "primary"} onClick={start} disabled={state.kind === "saving"}>
            {enrolledAt ? "Record again" : "Read it aloud"}
          </Button>
        )}
        {!!enrolledAt && !recording && (
          <Button variant="ghost" onClick={() => removeVoiceSample()}>
            Remove my voice sample
          </Button>
        )}
        <p className="text-[13px] text-muted" aria-live="polite">
          {recording
            ? "Listening… read the sentence above."
            : state.kind === "saving"
              ? "Saving…"
              : state.kind === "error"
                ? state.text
                : enrolledAt
                  ? `Saved ${new Date(enrolledAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}. Glinted now listens for your voice.`
                  : "Not set up yet. Until then, your side is whoever talks most."}
        </p>
      </div>
      {serverReady === false && (
        <p className="mt-3 text-[12.5px] text-muted">
          Voice matching uses server transcription (Deepgram), which isn&apos;t set up on this server yet. Your sample is saved
          and will be used once it is.
        </p>
      )}
    </div>
  );
}
