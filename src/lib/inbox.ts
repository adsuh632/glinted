"use client";

import { AnalyzeResponseSchema } from "./analysis";
import { buildConversation } from "./pipeline";
import { addConversations } from "./storage";
import type { AnalysisError } from "./types";

/**
 * Recordings made with the Chrome extension on other sites. The extension's content
 * script drops them in localStorage under this key when Glinted is open, then fires a
 * "glinted-inbox" event. Here they're turned into saved conversations.
 */
const INBOX = "glinted.inbox.v1";

interface InboxItem {
  id: string;
  createdAt: number;
  durationSec: number;
  transcript: string;
  speakers?: number;
  language?: string | null;
  result: unknown;
  error: string | null;
}

export function importInbox(): number {
  let items: InboxItem[];
  try {
    items = JSON.parse(window.localStorage.getItem(INBOX) || "[]");
  } catch {
    return 0;
  }
  if (!Array.isArray(items) || !items.length) return 0;

  const conversations = items
    .filter((it) => it && typeof it.id === "string" && typeof it.transcript === "string" && it.transcript.trim())
    .map((it) => {
      const parsed = AnalyzeResponseSchema.safeParse(it.result);
      const error: AnalysisError =
        it.error === "not_configured" || it.error === "busy" || it.error === "offline" ? it.error : "failed";
      return buildConversation(
        {
          id: it.id,
          createdAt: Number(it.createdAt) || Date.now(),
          durationSec: Math.max(1, Math.round(Number(it.durationSec) || 1)),
          transcript: it.transcript.slice(0, 30000),
          speakers: it.speakers,
          fromExtension: true,
          language: typeof it.language === "string" ? it.language.slice(0, 20) : undefined,
        },
        parsed.success ? { ok: true, data: parsed.data } : { ok: false, error },
      );
    });
  if (conversations.length && !addConversations(conversations)) return 0; // keep the inbox; try again later
  try {
    window.localStorage.removeItem(INBOX);
  } catch {
    /* ignore */
  }
  return conversations.length;
}
