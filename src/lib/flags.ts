import type { Conversation, Flag, Priority } from "./types";

/** Only flags tied to the user's chosen priorities are ever shown. */
export function visibleFlags(c: Conversation, priorities: Priority[]): Flag[] {
  return c.flags.filter((f) => priorities.includes(f.priority));
}

export function momentsLabel(n: number) {
  if (n === 0) return "No moments";
  return `${n} moment${n === 1 ? "" : "s"}`;
}
