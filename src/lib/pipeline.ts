"use client";

import type { AnalyzeResponse } from "./analysis";
import type { ProgressEvent, Stage } from "./progress";
import { computeMetrics, words } from "./metrics";
import { getConversations, getSettings, saveConversation } from "./storage";
import type { AnalysisError, Approach, Conversation, TimedSegment } from "./types";

export const AVG_WPM = 140;

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function estimateDurationSec(transcript: string) {
  return Math.max(5, Math.round((words(transcript).length / AVG_WPM) * 60));
}

function fallbackTitle(transcript: string) {
  const w = transcript.split(/\s+/).slice(0, 6).join(" ");
  return w.length < transcript.length ? `${w}…` : w;
}

/** Every "Sounds like me" pick so far, newest conversations first. */
export function recentPickedApproaches(limit = 30): Approach[] {
  return getConversations()
    .flatMap((c) => c.flags.map((f) => f.picked))
    .filter((a): a is Approach => !!a)
    .slice(0, limit);
}

export type OnStage = (stage: Stage, moments?: number) => void;
type AnalyzeResult = { ok: true; data: AnalyzeResponse } | { ok: false; error: AnalysisError };

/** Reads the NDJSON progress stream from /api/analyze, reporting each step as it happens. */
async function readProgress(res: Response, onStage: OnStage): Promise<AnalyzeResult> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let ev: ProgressEvent;
      try {
        ev = JSON.parse(line) as ProgressEvent;
      } catch {
        continue;
      }
      if (ev.type === "stage") onStage(ev.stage, ev.moments);
      else if (ev.type === "result") return { ok: true, data: ev.data as AnalyzeResponse };
      else if (ev.type === "error")
        return { ok: false, error: ev.error === "not_configured" || ev.error === "busy" ? ev.error : "failed" };
    }
    if (done) return { ok: false, error: "failed" };
  }
}

async function analyze(transcript: string, onStage: OnStage = () => {}, language?: string): Promise<AnalyzeResult> {
  const settings = getSettings();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, error: "offline" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 150_000);
  onStage("reading");
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
      signal: ctrl.signal,
      body: JSON.stringify({
        transcript,
        priorities: settings.priorities.length ? settings.priorities : ["get-to-the-point"],
        crutchWords: settings.crutchWords,
        recentPickedApproaches: recentPickedApproaches(),
        ...(language ? { language } : {}),
      }),
    });
    if (res.ok && res.body && (res.headers.get("content-type") ?? "").includes("ndjson")) {
      return await readProgress(res, onStage);
    }
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, data: json as AnalyzeResponse };
    const err = json?.error;
    return { ok: false, error: err === "not_configured" || err === "busy" ? err : "failed" };
  } catch {
    return { ok: false, error: navigator.onLine === false ? "offline" : "failed" };
  } finally {
    clearTimeout(timer);
  }
}

export function buildConversation(
  c: Pick<Conversation, "id" | "createdAt" | "durationSec" | "transcript" | "isSample" | "speakers" | "fromExtension" | "timeline" | "hasAudio" | "language">,
  result: AnalyzeResult): Conversation {
  const { crutchWords } = getSettings();
  const base = {
    id: c.id,
    createdAt: c.createdAt,
    durationSec: c.durationSec,
    transcript: c.transcript,
    isSample: c.isSample,
    speakers: c.speakers,
    fromExtension: c.fromExtension,
    timeline: c.timeline,
    hasAudio: c.hasAudio,
    language: c.language,
  };
  if (result.ok) {
    const d = result.data;
    return {
      ...base,
      title: d.title,
      sections: d.sections,
      flags: d.flags.map((f) => ({ ...f, id: `${base.id}-${f.id}` })),
      vagueWords: d.vagueWords,
      pattern: d.pattern,
      metrics: computeMetrics(d.sections, d.flags, base.durationSec, crutchWords, base.language, d.feelingWords),
      analysisError: undefined,
    };
  }
  const sections = [{ label: "Your words", text: base.transcript }];
  return {
    ...base,
    title: fallbackTitle(base.transcript),
    sections,
    flags: [],
    vagueWords: [],
    pattern: "",
    metrics: computeMetrics(sections, [], base.durationSec, crutchWords, base.language),
    analysisError: result.error,
  };
}

export type ProcessResult =
  | { ok: true; conversation: Conversation; analysisError?: AnalysisError }
  | { ok: false; reason: "storage" };

/**
 * Turns a finished transcript into a saved conversation: AI analysis first, then save.
 * If the analysis fails, the words are still saved so nothing is lost, and the recap
 * offers "Try again".
 */
export async function processTranscript(
  transcript: string,
  durationSec: number,
  opts: { onStage?: OnStage; speakers?: number; timeline?: TimedSegment[]; hasAudio?: boolean; language?: string } = {},
): Promise<ProcessResult> {
  const result = await analyze(transcript, opts.onStage, opts.language);
  const conversation = buildConversation(
    {
      id: newId(),
      createdAt: Date.now(),
      durationSec,
      transcript,
      speakers: opts.speakers,
      timeline: opts.timeline,
      hasAudio: opts.hasAudio,
      language: opts.language,
    },
    result,
  );
  if (!saveConversation(conversation)) return { ok: false, reason: "storage" };
  return { ok: true, conversation, analysisError: conversation.analysisError };
}

/** Re-run analysis for a saved conversation whose analysis failed. */
export async function reanalyze(c: Conversation, onStage?: OnStage): Promise<ProcessResult> {
  const result = await analyze(c.transcript, onStage, c.language);
  const conversation = buildConversation(c, result);
  if (!saveConversation(conversation)) return { ok: false, reason: "storage" };
  return { ok: true, conversation, analysisError: conversation.analysisError };
}
