import { z } from "zod";
import { APPROACHES, PRIORITIES, SIGNALS, type Flag, type Priority, type Section } from "./types";

/** What the browser sends to POST /api/analyze. */
export const AnalyzeRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(30000),
  priorities: z.array(z.enum(PRIORITIES)).min(1).max(3),
  crutchWords: z.array(z.string().trim().min(1).max(40)).max(40),
  recentPickedApproaches: z.array(z.enum(APPROACHES)).max(100).default([]),
  /** The language Deepgram heard, as a BCP-47 tag like "es". Absent when unknown. */
  language: z.string().trim().max(20).optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/**
 * What the model is asked to return (structured output). Positions are NOT asked for:
 * the server finds each quote in the original words itself, which is more reliable.
 */
export const ModelOutputSchema = z.object({
  title: z.string(),
  sections: z.array(z.object({ label: z.string(), text: z.string() })),
  flags: z.array(
    z.object({
      priority: z.enum(PRIORITIES),
      quote: z.string(),
      sectionIndex: z.number().int(),
      signal: z.enum(SIGNALS),
      why: z.string(),
      missing: z.string(),
      versions: z.array(z.object({ approach: z.enum(APPROACHES), text: z.string() })),
    }),
  ),
  vagueWords: z.array(z.object({ word: z.string(), suggestions: z.array(z.string()) })),
  feelingWords: z.array(z.string()),
  pattern: z.string(),
});
export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/** What POST /api/analyze returns: the brief's contract, fully validated. */
export const AnalyzeResponseSchema = z.object({
  title: z.string().min(1),
  sections: z.array(z.object({ label: z.string().min(1), text: z.string().min(1) })).min(1),
  flags: z.array(
    z.object({
      id: z.string(),
      priority: z.enum(PRIORITIES),
      quote: z.string().min(1),
      sectionIndex: z.number().int().min(0),
      start: z.number().int().min(0),
      end: z.number().int().min(1),
      signal: z.enum(SIGNALS),
      why: z.string().min(1),
      missing: z.string().min(1),
      versions: z
        .array(z.object({ approach: z.enum(APPROACHES), text: z.string().min(1) }))
        .length(3),
    }),
  ),
  vagueWords: z.array(z.object({ word: z.string(), suggestions: z.array(z.string()) })),
  /** Feelings the speaker actually named, in their own words (any language). */
  feelingWords: z.array(z.string()).default([]),
  pattern: z.string(),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

// ---------------------------------------------------------------------------

/** Word tokens with their character positions in the original string. */
function tokens(text: string) {
  const out: { word: string; start: number; end: number }[] = [];
  // Letters and digits in any script, so non-English transcripts are checked word by word too.
  const re = /[\p{L}\p{M}\p{N}']+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ word: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length });
  return out;
}

/**
 * Rebuild the sections from the ORIGINAL transcript, using the model's sections only for
 * their labels and where each one ends. This guarantees the recap shows the speaker's
 * exact words and punctuation, even if the model tidied something up.
 * Fails if the model added, dropped or changed any word.
 */
export function rebuildSections(transcript: string, modelSections: Section[]): Section[] | null {
  const orig = tokens(transcript);
  const counts = modelSections.map((s) => tokens(s.text).length);
  const modelWords = modelSections.flatMap((s) => tokens(s.text).map((t) => t.word));
  if (modelWords.length !== orig.length) return null;
  if (modelWords.some((w, i) => w !== orig[i].word)) return null;

  const out: Section[] = [];
  let wi = 0;
  let charStart = 0;
  modelSections.forEach((s, i) => {
    const n = counts[i];
    if (n === 0) return;
    wi += n;
    const isLast = wi >= orig.length;
    // End each section just before the next section's first word.
    const charEnd = isLast ? transcript.length : orig[wi].start;
    const text = transcript.slice(charStart, charEnd).trim();
    if (text) out.push({ label: s.label.trim() || `Part ${out.length + 1}`, text });
    charStart = charEnd;
  });
  return out.length ? out : null;
}

const norm = (s: string) => s.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

/** Find a quote in a section, tolerating case, curly quotes and spacing differences. */
export function locate(sectionText: string, quote: string): { start: number; end: number } | null {
  const q = quote.trim().replace(/^["“]|["”]$/g, "").trim();
  if (!q) return null;
  const hay = norm(sectionText);
  const exact = hay.indexOf(norm(q));
  if (exact >= 0) return { start: exact, end: exact + q.length };
  // Whitespace-tolerant match.
  const pattern = norm(q)
    .split(/\s+/)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const m = new RegExp(pattern).exec(hay);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

export type ValidationResult =
  | { ok: true; value: AnalyzeResponse; dropped: number }
  | { ok: false; reason: string };

/** Turn raw model output into the validated contract, or explain what was wrong. */
export function validateModelOutput(
  transcript: string,
  priorities: Priority[],
  raw: ModelOutput,
): ValidationResult {
  const sections = rebuildSections(transcript, raw.sections);
  if (!sections) {
    return {
      ok: false,
      reason:
        "The sections changed the speaker's words. Every word of the transcript must appear in the sections, in order, unchanged.",
    };
  }

  const flags: Flag[] = [];
  let dropped = 0;
  const taken: { s: number; start: number; end: number }[] = [];
  for (const f of raw.flags) {
    if (!priorities.includes(f.priority)) {
      dropped++;
      continue;
    }
    // Find the quote in its stated section first, then anywhere.
    const order = [f.sectionIndex, ...sections.map((_, i) => i).filter((i) => i !== f.sectionIndex)];
    let hit: { s: number; start: number; end: number } | null = null;
    for (const s of order) {
      if (!sections[s]) continue;
      const loc = locate(sections[s].text, f.quote);
      if (loc) {
        hit = { s, ...loc };
        break;
      }
    }
    const versions = APPROACHES.map((a) => f.versions.find((v) => v.approach === a && v.text.trim()));
    const overlaps = hit && taken.some((t) => t.s === hit!.s && hit!.start < t.end && t.start < hit!.end);
    if (!hit || overlaps || versions.some((v) => !v) || !f.why.trim() || !f.missing.trim()) {
      dropped++;
      continue;
    }
    taken.push(hit);
    flags.push({
      id: `f${flags.length + 1}`,
      priority: f.priority,
      quote: sections[hit.s].text.slice(hit.start, hit.end),
      sectionIndex: hit.s,
      start: hit.start,
      end: hit.end,
      signal: f.signal,
      why: f.why.trim(),
      missing: f.missing.trim(),
      versions: versions.map((v) => ({ approach: v!.approach, text: v!.text.trim() })),
    });
  }

  const value = {
    title: raw.title.trim().slice(0, 80) || "Untitled conversation",
    sections,
    flags: flags.sort((a, b) => a.sectionIndex - b.sectionIndex || a.start - b.start),
    vagueWords: raw.vagueWords
      .filter((v) => v.word.trim())
      .slice(0, 8)
      .map((v) => ({ word: v.word.trim(), suggestions: v.suggestions.map((s) => s.trim()).filter(Boolean).slice(0, 4) })),
    feelingWords: Array.from(new Set(raw.feelingWords.map((w) => w.trim().toLowerCase()).filter(Boolean))).slice(0, 12),
    pattern: raw.pattern.trim(),
  };
  const parsed = AnalyzeResponseSchema.safeParse(value);
  if (!parsed.success) return { ok: false, reason: "The output didn't match the required shape." };
  return { ok: true, value: parsed.data, dropped };
}
