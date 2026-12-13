"use client";

import type { TimedSegment } from "./types";

/**
 * Records the mic for server-side transcription. Every few minutes it starts a fresh
 * file, so each upload stays well under the 4.5 MB request limit and long
 * conversations still work. ~24 kbps Opus is plenty for speech.
 */
const SEGMENT_MS = 8 * 60_000;

function pickType() {
  const types = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
  return types.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
}

export function canRecordAudio() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export function createAudioRecorder(stream: MediaStream) {
  const mimeType = pickType();
  const segments: Blob[] = [];
  let rec: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  function startSegment() {
    chunks = [];
    rec = new MediaRecorder(stream, { mimeType: mimeType || undefined, audioBitsPerSecond: 24_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(1000);
  }
  function endSegment(): Promise<void> {
    const r = rec;
    if (!r || r.state === "inactive") return Promise.resolve();
    return new Promise((resolve) => {
      r.onstop = () => {
        if (chunks.length) segments.push(new Blob(chunks, { type: r.mimeType || mimeType || "audio/webm" }));
        resolve();
      };
      r.stop();
    });
  }

  startSegment();
  timer = setInterval(async () => {
    if (stopped) return;
    await endSegment();
    if (!stopped) startSegment();
  }, SEGMENT_MS);

  return {
    async stop(): Promise<Blob[]> {
      stopped = true;
      if (timer) clearInterval(timer);
      await endSegment();
      return segments;
    },
    cancel() {
      stopped = true;
      if (timer) clearInterval(timer);
      try {
        rec?.stop();
      } catch {
        /* ignore */
      }
    },
  };
}

/**
 * One continuous recording of the whole conversation, kept on this device so you can
 * listen back. Separate from the segmented recorder above, whose pieces can't be joined
 * into one playable file.
 */
export function createPlaybackRecorder(stream: MediaStream) {
  const mimeType = pickType();
  const chunks: Blob[] = [];
  const rec = new MediaRecorder(stream, { mimeType: mimeType || undefined, audioBitsPerSecond: 32_000 });
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const startedAt = Date.now();
  rec.start(1000);
  return {
    startedAt,
    stop(): Promise<{ blob: Blob; durationSec: number } | null> {
      const durationSec = (Date.now() - startedAt) / 1000;
      if (rec.state === "inactive") return Promise.resolve(null);
      return new Promise((resolve) => {
        rec.onstop = () =>
          resolve(chunks.length ? { blob: new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" }), durationSec } : null);
        rec.stop();
      });
    },
    cancel() {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    },
  };
}

export interface TranscribeResult {
  transcript: string;
  durationSec: number;
  speakingSec: number;
  speakers: number;
  /** Your utterances with Deepgram's times, in seconds from the start of that piece. */
  segments?: TimedSegment[];
}

let enabledCache: Promise<boolean> | null = null;
/** Whether the server has Deepgram set up. Asked once per page load. */
export function serverTranscriptionEnabled(): Promise<boolean> {
  enabledCache ??= fetch("/api/transcribe")
    .then((r) => r.json())
    .then((j) => !!j?.enabled)
    .catch(() => false);
  return enabledCache;
}

/** Sends each recorded segment to /api/transcribe in order and joins the results. */
export async function transcribeSegments(segments: Blob[]): Promise<TranscribeResult | null> {
  const parts: TranscribeResult[] = [];
  for (const blob of segments) {
    if (blob.size < 1200) continue; // a fraction of a second of silence
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": blob.type || "audio/webm" },
        body: blob,
      });
      if (!res.ok) return null;
      parts.push((await res.json()) as TranscribeResult);
    } catch {
      return null;
    }
  }
  if (!parts.length) return { transcript: "", durationSec: 0, speakingSec: 0, speakers: 1, segments: [] };
  // Each piece's times start at zero; shift them so they line up with the whole recording.
  let offset = 0;
  const timed: TimedSegment[] = [];
  for (const p of parts) {
    for (const s of p.segments ?? []) timed.push({ start: s.start + offset, end: s.end + offset, text: s.text });
    offset += p.durationSec;
  }
  return {
    segments: timed,
    transcript: parts.map((p) => p.transcript).filter(Boolean).join(" "),
    durationSec: parts.reduce((a, p) => a + p.durationSec, 0),
    speakingSec: parts.reduce((a, p) => a + p.speakingSec, 0),
    speakers: Math.max(...parts.map((p) => p.speakers)),
  };
}
