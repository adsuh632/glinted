import { z } from "zod";
import { PRIORITIES } from "./types";

/** One conversation as the assistant sees it. Built on the device from saved data. */
export const ChatConversationSchema = z.object({
  id: z.string().max(80),
  title: z.string().max(200),
  date: z.string().max(40),
  durationSec: z.number().min(0).max(36000),
  isSample: z.boolean().optional(),
  analyzed: z.boolean(),
  /** Full words, or null when over the budget (older conversations). */
  transcript: z.string().max(40000).nullable(),
  sections: z.array(z.string().max(80)).max(10),
  moments: z
    .array(
      z.object({
        priority: z.string().max(40),
        quote: z.string().max(400),
        why: z.string().max(600),
        picked: z.string().max(40).optional(),
      }),
    )
    .max(20),
  stats: z.object({
    words: z.number(),
    wpm: z.number(),
    crutchWords: z.record(z.string(), z.number()),
    secondsToPoint: z.number(),
    differentWordsPct: z.number(),
    feelingWords: z.array(z.string().max(40)).max(40),
  }),
  pattern: z.string().max(400),
});

export const ChatRequestSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
    .min(1)
    .max(40)
    .refine((m) => m[0].role === "user" && m[m.length - 1].role === "user", "must start and end with the user"),
  context: z.object({
    name: z.string().max(40),
    today: z.string().max(40),
    priorities: z.array(z.enum(PRIORITIES)).max(3),
    crutchWords: z.array(z.string().max(40)).max(40),
    conversations: z.array(ChatConversationSchema).max(200),
  }),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ChatConversation = z.infer<typeof ChatConversationSchema>;

/** Marker the server appends to the text stream if something goes wrong mid-answer. */
export const STREAM_ERROR = "\u0000ERR:";
