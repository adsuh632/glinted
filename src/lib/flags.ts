import type { Approach, Conversation, Flag, Priority } from "./types";

/** Only flags tied to the user's chosen priorities are ever shown. */
export function visibleFlags(c: Conversation, priorities: Priority[]): Flag[] {
  return c.flags.filter((f) => priorities.includes(f.priority));
}

export function momentsLabel(n: number) {
  if (n === 0) return "No moments";
  return `${n} moment${n === 1 ? "" : "s"}`;
}

/** Version styles the user has picked, most-picked first (preference learning). */
export function pickCounts(conversations: Conversation[]): Record<Approach, number> {
  const counts: Record<Approach, number> = { "setup-first": 0, "name-the-feeling": 0, analogy: 0 };
  for (const c of conversations) for (const f of c.flags) if (f.picked) counts[f.picked]++;
  return counts;
}

export function preferredApproaches(conversations: Conversation[]): Approach[] {
  const counts = pickCounts(conversations);
  return (Object.keys(counts) as Approach[])
    .filter((a) => counts[a] > 0)
    .sort((a, b) => counts[b] - counts[a]);
}
