"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { visibleFlags } from "@/lib/flags";
import { openMicLevel } from "@/lib/mic-level";
import { processTranscript } from "@/lib/pipeline";
import { createTranscriber, isSpeechSupported, type SpeechErrorKind } from "@/lib/speech";
import { getSettings } from "@/lib/storage";
import type { AnalysisError } from "@/lib/types";

export type RecError = SpeechErrorKind | "storage" | "analysis";

export type RecState =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "listening" }
  | { kind: "processing" }
  | { kind: "saved"; id: string; moments: number; analysisError?: AnalysisError }
  | { kind: "empty" }
  | { kind: "error"; error: RecError };

type Ctx = {
  state: RecState;
  supported: boolean | null;
  start: () => void;
  stop: () => void;
  cancel: () => void;
  dismiss: () => void;
  /** Save a typed or pasted transcript through the same pipeline as a recording. */
  submitTranscript: (text: string, durationSec: number) => Promise<boolean>;
  pasteOpen: boolean;
  openPaste: (reason?: "unsupported") => void;
  closePaste: () => void;
  pasteReason: "unsupported" | null;
  subscribeLevel: (fn: (level: number) => void) => () => void;
};

const RecorderContext = createContext<Ctx | null>(null);

export function useRecorder() {
  const ctx = useContext(RecorderContext);
  if (!ctx) throw new Error("useRecorder must be inside RecorderProvider");
  return ctx;
}

const HOLD_MS = 400; // Space held longer than this = push-to-talk; a quick tap toggles.

const noopSubscribe = () => () => {};

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.closest("input, textarea, select, [contenteditable], dialog")) return true;
  // A button reached with the keyboard keeps Space for pressing it. A button or link that
  // was just clicked with the mouse still has focus, but shouldn't block the shortcut.
  return !!el.closest("button, [role=button]") && el.matches(":focus-visible");
}

export function RecorderProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RecState>({ kind: "idle" });
  const supported = useSyncExternalStore(noopSubscribe, isSpeechSupported, () => null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteReason, setPasteReason] = useState<"unsupported" | null>(null);

  const stateRef = useRef<RecState>(state);
  // Keep the ref and the rendered state in step, so event handlers never read a stale state.
  const go = useCallback((s: RecState) => {
    stateRef.current = s;
    setState(s);
  }, []);
  const session = useRef<{
    transcriber: ReturnType<typeof createTranscriber> | null;
    closeMic: (() => void) | null;
    startedAt: number;
    pendingStop: boolean;
  } | null>(null);
  const levelSubs = useRef(new Set<(l: number) => void>());
  const space = useRef<{ downAt: number; startedHere: boolean } | null>(null);

  const teardown = useCallback(() => {
    session.current?.closeMic?.();
    levelSubs.current.forEach((fn) => fn(0));
    session.current = null;
  }, []);

  const fail = useCallback(
    (error: RecError) => {
      session.current?.transcriber?.cancel();
      teardown();
      go({ kind: "error", error });
    },
    [go, teardown],
  );

  const finish = useCallback(
    async (text: string, durationSec: number) => {
      if (!text.trim()) {
        go({ kind: "empty" });
        return false;
      }
      go({ kind: "processing" });
      const result = await processTranscript(text, durationSec);
      if (!result.ok) {
        go({ kind: "error", error: result.reason });
        return false;
      }
      const moments = visibleFlags(result.conversation, getSettings().priorities).length;
      go({ kind: "saved", id: result.conversation.id, moments, analysisError: result.analysisError });
      return true;
    },
    [go],
  );

  const stop = useCallback(async () => {
    const s = session.current;
    if (!s) return;
    if (stateRef.current.kind === "starting") {
      s.pendingStop = true;
      return;
    }
    if (stateRef.current.kind !== "listening" || !s.transcriber) return;
    const durationSec = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
    go({ kind: "processing" });
    const text = await s.transcriber.stop();
    teardown();
    await finish(text, durationSec);
  }, [finish, go, teardown]);

  const start = useCallback(async () => {
    const k = stateRef.current.kind;
    if (k === "starting" || k === "listening" || k === "processing") return;
    if (!isSpeechSupported()) {
      setPasteReason("unsupported");
      setPasteOpen(true);
      return;
    }
    session.current = { transcriber: null, closeMic: null, startedAt: 0, pendingStop: false };
    go({ kind: "starting" });
    try {
      const closeMic = await openMicLevel((l) => levelSubs.current.forEach((fn) => fn(l)));
      if (!session.current) return closeMic(); // cancelled while the permission prompt was up
      session.current.closeMic = closeMic;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      return fail(name === "NotFoundError" ? "no-mic" : "mic-denied");
    }
    try {
      session.current.transcriber = createTranscriber({ onFatal: fail });
    } catch {
      return fail("unsupported");
    }
    session.current.startedAt = Date.now();
    go({ kind: "listening" });
    if (session.current.pendingStop) {
      stop();
    }
  }, [fail, go, stop]);

  const cancel = useCallback(() => {
    session.current?.transcriber?.cancel();
    teardown();
    go({ kind: "idle" });
  }, [go, teardown]);

  const dismiss = useCallback(() => go({ kind: "idle" }), [go]);

  // Space: hold to talk, or tap to start and tap again to stop.
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target) || pasteOpen) return;
      e.preventDefault(); // don't scroll the page
      if (e.repeat) return;
      const k = stateRef.current.kind;
      if (k === "listening" || k === "starting") {
        space.current = { downAt: Date.now(), startedHere: false };
        stop();
      } else if (k !== "processing") {
        space.current = { downAt: Date.now(), startedHere: true };
        start();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !space.current) return;
      e.preventDefault(); // a mouse-focused button shouldn't also get "clicked" by Space
      const { downAt, startedHere } = space.current;
      space.current = null;
      if (startedHere && Date.now() - downAt >= HOLD_MS) stop();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [start, stop, pasteOpen]);

  // Clean up the mic if the app unmounts mid-recording.
  useEffect(() => () => {
    session.current?.transcriber?.cancel();
    session.current?.closeMic?.();
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      state,
      supported,
      start,
      stop,
      cancel,
      dismiss,
      submitTranscript: finish,
      pasteOpen,
      pasteReason,
      openPaste: (reason) => {
        setPasteReason(reason ?? null);
        setPasteOpen(true);
      },
      closePaste: () => setPasteOpen(false),
      subscribeLevel: (fn) => {
        levelSubs.current.add(fn);
        return () => levelSubs.current.delete(fn);
      },
    }),
    [state, supported, start, stop, cancel, dismiss, finish, pasteOpen, pasteReason],
  );

  return <RecorderContext.Provider value={value}>{children}</RecorderContext.Provider>;
}
