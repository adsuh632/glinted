import { z } from "zod";

/** "Learn from a speaker you admire": a pasted transcript in, 3–5 pointers out. */
export const AdmireRequestSchema = z.object({
  speaker: z.string().trim().max(80).default(""),
  transcript: z.string().trim().min(80).max(20000),
  /** A few lines of your own words, so the "in your words" example sounds like you. */
  yourWords: z.string().max(3000).default(""),
});

export const AdmireModelSchema = z.object({
  summary: z.string(),
  pointers: z.array(
    z.object({
      title: z.string(),
      fromThem: z.string(),
      inYourWords: z.string(),
    }),
  ),
});

export const AdmireResponseSchema = z.object({
  summary: z.string().min(1),
  pointers: z
    .array(z.object({ title: z.string().min(1), fromThem: z.string().min(1), inYourWords: z.string().min(1) }))
    .min(3)
    .max(5),
});
export type AdmireResponse = z.infer<typeof AdmireResponseSchema>;

export interface AdmiredSpeaker extends AdmireResponse {
  id: string;
  speaker: string;
  at: number;
}
