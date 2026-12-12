"use client";

import type { ChatConversation } from "./chat-schema";
import { STREAM_ERROR } from "./chat-schema";
import { getConversations, getSettings, type ChatMessage } from "./storage";
import type { Conversation } from "./types";

/** Roughly 60k tokens of transcripts, newest first. Older ones go in as stats only. */
const TRANSCRIPT_BUDGET = 240_000;

function toChat(c: Conversation, withWords: boolean): ChatConversation {
  return {
    id: c.id,
    title: c.title.slice(0, 200),
    date: new Date(c.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }),
    durationSec: Math.round(c.durationSec),
    isSample: c.isSample || undefined,
    analyzed: !c.analysisError,
    transcript: withWords ? c.transcript.slice(0, 40000) : null,
    sections: c.sections.map((s) => s.label.slice(0, 80)).slice(0, 10),
    moments: c.flags.slice(0, 20).map((f) => ({
      priority: f.priority,
      quote: f.quote.slice(0, 400),
      why: f.why.slice(0, 600),
      picked: f.picked,
    })),
    stats: {
      words: c.metrics.wordCount,
      wpm: c.metrics.wpm,
      crutchWords: c.metrics.crutchCounts,
      secondsToPoint: c.metrics.timeToPointSec,
      differentWordsPct: Math.round(c.metrics.uniqueRatio * 100),
      feelingWords: c.metrics.feelingWords.slice(0, 40),
    },
    pattern: c.pattern.slice(0, 400),
  };
}

export function buildChatContext() {
  const s = getSettings();
  let budget = TRANSCRIPT_BUDGET;
  const conversations = getConversations()
    .slice(0, 200)
    .map((c) => {
      const fits = c.transcript.length <= budget;
      if (fits) budget -= c.transcript.length;
      return toChat(c, fits);
    });
  return {
    name: s.name,
    today: new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
    priorities: s.priorities,
    crutchWords: s.crutchWords,
    conversations,
  };
}

export type ChatError = "not_configured" | "busy" | "offline" | "failed" | "refusal";

export const CHAT_ERROR_COPY: Record<ChatError, string> = {
  not_configured: "The AI isn't set up yet. Add ANTHROPIC_API_KEY to .env.local and restart the app.",
  busy: "The AI is busy right now. Try again in a moment.",
  offline: "You're offline. Reconnect and try again.",
  failed: "Something went wrong getting an answer. Try again.",
  refusal: "I can't help with that one. Try asking about your conversations or how glinted works.",
};

/**
 * Sends the chat so far plus the saved conversations, and calls onText with the growing
 * answer as it streams in.
 */
export async function askGlinted(
  history: ChatMessage[],
  onText: (text: string) => void,
  signal?: AbortSignal,
): Promise<{ text: string; error?: ChatError }> {
  const offline = () => typeof navigator !== "undefined" && !navigator.onLine;
  if (offline()) return { text: "", error: "offline" };
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        messages: history.filter((m) => m.content.trim() && !m.error).slice(-40).map(({ role, content }) => ({ role, content })),
        context: buildChatContext(),
      }),
    });
  } catch {
    return { text: "", error: signal?.aborted ? undefined : offline() ? "offline" : "failed" };
  }
  if (!res.ok || !res.body) {
    const json = await res.json().catch(() => null);
    const e = json?.error;
    return { text: "", error: e === "not_configured" || e === "busy" ? e : "failed" };
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      const i = text.indexOf(STREAM_ERROR);
      if (i >= 0) {
        const kind = text.slice(i + STREAM_ERROR.length).trim() as ChatError;
        text = text.slice(0, i);
        onText(text);
        return { text, error: kind in CHAT_ERROR_COPY ? kind : "failed" };
      }
      onText(text);
    }
  } catch {
    return { text, error: signal?.aborted ? undefined : "failed" };
  }
  return { text };
}

export const SUGGESTIONS = [
  "Reflect on my last conversation",
  "Which word do I lean on most, and when?",
  "Compare this week to last week",
  "Which story should I practice again?",
  "How does glinted work?",
];
