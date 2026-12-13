"use client";

// Minimal typings for the Web Speech API (Chrome ships it as webkitSpeechRecognition).
interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}
type Ctor = new () => SpeechRecognitionLike;

function getCtor(): Ctor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechSupported() {
  return getCtor() !== null && !!navigator.mediaDevices?.getUserMedia;
}

export type SpeechErrorKind = "mic-denied" | "no-mic" | "network" | "unsupported";

/**
 * Continuous transcription that survives Chrome's habit of ending a session after a
 * pause: if it ends while we still want to listen, it quietly starts again.
 */
export function createTranscriber(opts: { onFatal: (kind: SpeechErrorKind) => void }) {
  const C = getCtor();
  if (!C) throw new Error("unsupported");
  const rec = new C();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = navigator.language || "en-US";

  /** Each final phrase and when it arrived (ms since epoch): a rough timestamp for listening back. */
  const finals: { text: string; at: number }[] = [];
  let interim = "";
  let wanted = true;
  let endResolve: (() => void) | null = null;

  rec.onresult = (e) => {
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        const text = r[0].transcript.trim();
        if (text) finals.push({ text, at: Date.now() });
      }
      else interim += r[0].transcript;
    }
  };
  rec.onerror = (e) => {
    if (e.error === "no-speech" || e.error === "aborted") return; // harmless; onend restarts
    wanted = false;
    if (e.error === "not-allowed" || e.error === "service-not-allowed") opts.onFatal("mic-denied");
    else if (e.error === "audio-capture") opts.onFatal("no-mic");
    else if (e.error === "network") opts.onFatal("network");
  };
  rec.onend = () => {
    if (wanted) {
      try {
        rec.start();
        return;
      } catch {
        /* fall through */
      }
    }
    endResolve?.();
  };

  rec.start();

  const clean = (t: string) => t.replace(/\s+/g, " ").trim();
  const text = () => clean([...finals.map((f) => f.text), interim.trim()].filter(Boolean).join(" "));
  /** The phrases with their arrival times, including any words still in progress. */
  const parts = (stoppedAt: number) => {
    const out = finals.map((f) => ({ text: clean(f.text), at: f.at }));
    if (interim.trim()) out.push({ text: clean(interim), at: stoppedAt });
    return out.filter((p) => p.text);
  };

  return {
    /** Stop and wait for the last words to arrive (up to 1.5s). */
    stop(): Promise<{ text: string; parts: { text: string; at: number }[] }> {
      wanted = false;
      const stoppedAt = Date.now();
      return new Promise((resolve) => {
        const done = () => resolve({ text: text(), parts: parts(stoppedAt) });
        endResolve = done;
        setTimeout(done, 1500);
        try {
          rec.stop();
        } catch {
          done();
        }
      });
    },
    cancel() {
      wanted = false;
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    },
  };
}
