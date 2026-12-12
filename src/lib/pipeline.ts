"use client";

import { computeMetrics, words } from "./metrics";
import { getSettings, saveConversation } from "./storage";
import type { Conversation } from "./types";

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

export type ProcessResult = { ok: true; conversation: Conversation } | { ok: false; reason: "storage" };

/**
 * Turns a finished transcript into a saved conversation.
 * Step 3: stores the words as one section with no flags. Step 4 adds AI analysis here.
 */
export async function processTranscript(
  transcript: string,
  durationSec: number,
): Promise<ProcessResult> {
  const settings = getSettings();
  const sections = [{ label: "Transcript", text: transcript }];
  const conversation: Conversation = {
    id: newId(),
    title: fallbackTitle(transcript),
    createdAt: Date.now(),
    durationSec,
    transcript,
    sections,
    flags: [],
    vagueWords: [],
    pattern: "",
    metrics: computeMetrics(sections, [], durationSec, settings.crutchWords),
  };
  if (!saveConversation(conversation)) return { ok: false, reason: "storage" };
  return { ok: true, conversation };
}
