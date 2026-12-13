import { PRIORITY_INFO } from "./priorities";
import { tally } from "./onboarding";
import { PART_LABEL, PART_OF, viewFor, type Part, type Score } from "./score";
import { PRIORITIES, type Priority, type Settings } from "./types";

/** A part counts as strong in a conversation at this score, or this far above your average. */
export const STRONG_AT = 80;
export const STRONG_ABOVE = 10;
/** Strong in at least this many of your last WINDOW conversations. */
export const STRONG_IN = 4;
export const WINDOW = 5;
export const SNOOZE_MS = 7 * 86_400_000;

export interface FocusSuggestion {
  part: Part;
  strongIn: number;
  /** The part to work on next and the priority that starts it. */
  nextPart: Part;
  next: Priority;
  message: string;
}

export function suggestFocus(history: Score[], settings: Settings, now = Date.now()): FocusSuggestion | null {
  if (settings.focusSnoozeUntil > now || history.length < WINDOW) return null;
  const recent = history.slice(-WINDOW);
  let best: { part: Part; n: number } | null = null;
  for (const part of ["flow", "picture"] as Part[]) {
    if (!settings.priorities.some((p) => PART_OF[p] === part)) continue;
    const n = recent.filter((s) => {
      const v = viewFor(history, s.id)!;
      const score = s.parts[part] ?? 0;
      return score >= STRONG_AT || score >= (v.partAverage[part] ?? 0) + STRONG_ABOVE;
    }).length;
    if (n >= STRONG_IN && (!best || n > best.n)) best = { part, n };
  }
  if (!best) return null;

  // Pace is only ever your own pick, never suggested (pace has no right answer).
  const free = PRIORITIES.filter((p) => p !== "pace" && !settings.priorities.includes(p));
  if (!free.length) return null;
  const other: Part = best.part === "flow" ? "picture" : "flow";
  // Prefer the other part, then what your onboarding answers pointed at.
  const votes = new Map(tally(settings.answers).map((t) => [t.priority, t.votes]));
  const ranked = free.slice().sort((a, b) => {
    const pa = PART_OF[a] === other ? 1 : 0;
    const pb = PART_OF[b] === other ? 1 : 0;
    return pb - pa || (votes.get(b) ?? 0) - (votes.get(a) ?? 0) || PRIORITIES.indexOf(a) - PRIORITIES.indexOf(b);
  });
  const next = ranked[0];
  const nextPart = PART_OF[next];
  const n80 = recent.filter((s) => (s.parts[best!.part] ?? 0) >= STRONG_AT).length;
  const how = n80 >= STRONG_IN ? `above ${STRONG_AT} in ${n80}` : `at least ${STRONG_ABOVE} points above your average in ${best.n}`;
  return {
    part: best.part,
    strongIn: best.n,
    nextPart,
    next,
    message: `Your ${PART_LABEL[best.part]} has been ${how} of your last ${WINDOW} conversations. Want to work on ${
      // Name the part when it's new to you; otherwise name the priority itself.
      nextPart === best.part || settings.priorities.some((p) => PART_OF[p] === nextPart)
        ? PRIORITY_INFO[next].label
        : PART_LABEL[nextPart]
    } next?`,
  };
}
