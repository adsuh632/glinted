"use client";

import type { AnalyzeResponse } from "./analysis";
import { computeMetrics, words } from "./metrics";
import { getConversations, getSettings, saveConversation } from "./storage";
import type { AnalysisError, Approach, Conversation } from "./types";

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

async function analyze(transcript: string): Promise<{ ok: true; data: AnalyzeResponse } | { ok: false; error: AnalysisError }> {
  const settings = getSettings();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, error: "offline" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 150_000);
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        transcript,
        priorities: settings.priorities.length ? settings.priorities : ["get-to-the-point"],
        crutchWords: settings.crutchWords,
        recentPickedApproaches: recentPickedApproaches(),
      }),
    });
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

function build(
  c: Pick<Conversation, "id" | "createdAt" | "durationSec" | "transcript" | "isSample">,
  result: Awaited<ReturnType<typeof analyze>>): Conversation {
  const { crutchWords } = getSettings();
  const base = { id: c.id, createdAt: c.createdAt, durationSec: c.durationSec, transcript: c.transcript, isSample: c.isSample };
  if (result.ok) {
    const d = result.data;
    return {
      ...base,
      title: d.title,
      sections: d.sections,
      flags: d.flags.map((f) => ({ ...f, id: `${base.id}-${f.id}` })),
      vagueWords: d.vagueWords,
      pattern: d.pattern,
      metrics: computeMetrics(d.sections, d.flags, base.durationSec, crutchWords),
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
    metrics: computeMetrics(sections, [], base.durationSec, crutchWords),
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
export async function processTranscript(transcript: string, durationSec: number): Promise<ProcessResult> {
  const result = await analyze(transcript);
  const conversation = build({ id: newId(), createdAt: Date.now(), durationSec, transcript }, result);
  if (!saveConversation(conversation)) return { ok: false, reason: "storage" };
  return { ok: true, conversation, analysisError: conversation.analysisError };
}

/** Re-run analysis for a saved conversation whose analysis failed. */
export async function reanalyze(c: Conversation): Promise<ProcessResult> {
  const result = await analyze(c.transcript);
  const conversation = build(c, result);
  if (!saveConversation(conversation)) return { ok: false, reason: "storage" };
  return { ok: true, conversation, analysisError: conversation.analysisError };
}
