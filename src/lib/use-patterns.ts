"use client";

import { useEffect, useMemo } from "react";
import { buildPatternSummary, detectPatterns, MIN_CONVERSATIONS } from "./patterns";
import type { PatternsResponse } from "./patterns-schema";
import { getPatternsCache, savePatternsCache, useConversations, usePatternsCache, useSettings } from "./storage";
import { useNow } from "./use-now";

function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const inflight = new Set<string>();

/**
 * Local patterns (always, computed from stored data) plus AI-written pattern cards, weekly
 * focus and new words from /api/patterns, cached until the underlying numbers change.
 * If the AI isn't available, everything falls back to the local engine.
 */
export function usePatterns() {
  const conversations = useConversations();
  const settings = useSettings();
  const cache = usePatternsCache();
  const now = useNow(10 * 60_000);

  const local = useMemo(
    () => (conversations && settings ? detectPatterns(conversations, settings.priorities, settings.crutchWords, now) : []),
    [conversations, settings, now],
  );

  const summary = useMemo(
    () =>
      conversations && settings && conversations.length >= MIN_CONVERSATIONS && settings.priorities.length
        ? buildPatternSummary(conversations, settings.priorities, settings.crutchWords, local, now)
        : null,
    [conversations, settings, local, now],
  );
  // Day-level time doesn't change the key; only the numbers do.
  const key = summary ? hash(JSON.stringify({ ...summary, conversations: summary.conversations.map((c) => ({ ...c, daysAgo: 0 })) })) : null;

  useEffect(() => {
    if (!summary || !key) return;
    const existing = getPatternsCache();
    // Reuse a good result; retry a failed one after 10 minutes (e.g. once a key is configured).
    if (existing?.key === key && (existing.data || Date.now() - existing.at < 10 * 60_000)) return;
    if (inflight.has(key)) return;
    inflight.add(key);
    fetch("/api/patterns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(summary),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        savePatternsCache(
          res.ok && json
            ? { key, at: Date.now(), data: json as PatternsResponse }
            : { key, at: Date.now(), data: null, error: json?.error ?? "failed" },
        );
      })
      .catch(() => savePatternsCache({ key, at: Date.now(), data: null, error: "offline" }))
      .finally(() => inflight.delete(key));
  }, [key, summary]);

  const ai = cache && cache.key === key ? cache.data : null;
  const loadingAI = !!key && (!cache || cache.key !== key);

  return {
    ready: !!conversations && !!settings,
    count: conversations?.length ?? 0,
    enough: (conversations?.length ?? 0) >= MIN_CONVERSATIONS,
    local,
    ai,
    loadingAI,
  };
}
