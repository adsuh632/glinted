import { z } from "zod";
import { PRIORITIES } from "./types";

/** Model-facing shape for POST /api/patterns (structured output). */
export const PatternsModelSchema = z.object({
  patterns: z.array(z.object({ title: z.string(), evidence: z.string(), priority: z.enum(PRIORITIES) })),
  weeklyFocus: z.object({ title: z.string(), tip: z.string() }),
  newWords: z.array(z.object({ word: z.string(), meaning: z.string(), insteadOf: z.string() })),
});

/** The validated contract the browser receives. */
export const PatternsResponseSchema = z.object({
  patterns: z
    .array(z.object({ title: z.string().min(1), evidence: z.string().min(1), priority: z.enum(PRIORITIES) }))
    .min(1)
    .max(3),
  weeklyFocus: z.object({ title: z.string().min(1), tip: z.string().min(1) }),
  newWords: z
    .array(z.object({ word: z.string().min(1), meaning: z.string().min(1), insteadOf: z.string().min(1) }))
    .length(5),
});
export type PatternsResponse = z.infer<typeof PatternsResponseSchema>;

/** Light validation of the numbers-only summary the browser sends. */
export const PatternsRequestSchema = z.object({
  priorities: z.array(z.enum(PRIORITIES)).min(1).max(3),
  conversationCount: z.number().int().min(0),
  conversations: z
    .array(
      z.object({
        daysAgo: z.number(),
        durationSec: z.number(),
        wordsPerMinute: z.number(),
        uniqueWordRatio: z.number(),
        timeToPointSec: z.number(),
        crutchWords: z.record(z.string().max(40), z.number()),
        crutchBySectionKind: z.record(z.string().max(40), z.number()),
        signals: z.record(z.string().max(40), z.number()),
        feelingWordsUsed: z.number(),
        vagueWords: z.array(z.string().max(40)).max(10),
        language: z.string().max(20).optional(),
      }),
    )
    .max(10),
  thisWeekVsLastWeek: z.array(z.object({ priority: z.enum(PRIORITIES), label: z.string(), thisWeek: z.string(), lastWeek: z.string() })),
  rewritePicks: z.record(z.string(), z.number()),
  detectedPatterns: z
    .array(z.object({ title: z.string().max(200), evidence: z.string().max(200), priority: z.enum(PRIORITIES).nullable() }))
    .max(20),
});
