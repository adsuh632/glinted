import type { Conversation, Flag } from "./types";

/**
 * Maps between places in the transcript and times in the audio. Timestamps are rough:
 * with the browser's speech recognition they're when each phrase was recognized; with
 * Deepgram they're its per-utterance times. Without any, time is spread evenly over the words.
 */

type Range = { s: number; e: number };

/** Where each section starts in the full transcript. Sections hold the same words, in order. */
export function sectionStarts(c: Conversation): number[] {
  const out: number[] = [];
  let cursor = 0;
  for (const sec of c.sections) {
    const probe = sec.text.slice(0, 40);
    const at = probe ? c.transcript.indexOf(probe, cursor) : -1;
    const start = at >= 0 ? at : cursor;
    out.push(start);
    cursor = start + sec.text.length;
  }
  return out;
}

/** Character range of each timed segment in the transcript. */
function segmentRanges(c: Conversation): Range[] {
  const tl = c.timeline ?? [];
  const out: Range[] = [];
  let cursor = 0;
  for (const seg of tl) {
    const probe = seg.text.slice(0, 30);
    const at = probe ? c.transcript.indexOf(probe, cursor) : -1;
    const s = at >= 0 ? at : cursor;
    out.push({ s, e: s + seg.text.length });
    cursor = s + seg.text.length;
  }
  return out;
}

export function timeAtChar(c: Conversation, abs: number, duration: number): number {
  const tl = c.timeline;
  const len = Math.max(1, c.transcript.length);
  if (!tl?.length) return (abs / len) * duration;
  const ranges = segmentRanges(c);
  let i = ranges.findIndex((r, k) => abs < (ranges[k + 1]?.s ?? Infinity));
  if (i < 0) i = ranges.length - 1;
  const r = ranges[i];
  const seg = tl[i];
  const frac = Math.min(1, Math.max(0, (abs - r.s) / Math.max(1, r.e - r.s)));
  return seg.start + frac * Math.max(0, seg.end - seg.start);
}

/** When a flagged phrase was said. */
export function flagTime(c: Conversation, f: Flag, duration: number): number {
  const starts = sectionStarts(c);
  return timeAtChar(c, (starts[f.sectionIndex] ?? 0) + f.start, duration);
}

/** The stretch of transcript being played at time t, as a character range. */
export function rangeAtTime(c: Conversation, t: number, duration: number): Range | null {
  const tl = c.timeline;
  if (tl?.length) {
    const i = tl.findIndex((seg, k) => t >= seg.start && t < (tl[k + 1]?.start ?? Infinity));
    if (i < 0) return null;
    return segmentRanges(c)[i] ?? null;
  }
  if (!duration) return null;
  // No timestamps: the sentence at the same fraction of the way through.
  const at = Math.floor((t / duration) * c.transcript.length);
  const text = c.transcript;
  const before = text.slice(0, at);
  const s = Math.max(before.lastIndexOf(". "), before.lastIndexOf("? "), before.lastIndexOf("! "));
  const m = /[.?!](\s|$)/.exec(text.slice(at));
  return { s: s >= 0 ? s + 2 : 0, e: m ? at + m.index + 1 : text.length };
}

/** Splits a transcript range into per-section ranges, in each section's own offsets. */
export function toSectionRanges(c: Conversation, r: Range): { section: number; start: number; end: number }[] {
  const starts = sectionStarts(c);
  const out: { section: number; start: number; end: number }[] = [];
  c.sections.forEach((sec, i) => {
    const s0 = starts[i];
    const s1 = s0 + sec.text.length;
    const start = Math.max(r.s, s0);
    const end = Math.min(r.e, s1);
    if (end > start) out.push({ section: i, start: start - s0, end: end - s0 });
  });
  return out;
}
