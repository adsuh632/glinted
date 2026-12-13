"use client";

import { useMemo } from "react";
import { scoreHistory, type Score } from "./score";
import type { Conversation, Settings } from "./types";

/** Every analyzed conversation's Glint score, oldest first, for the priorities you picked. */
export function useScoreHistory(conversations: Conversation[] | null, settings: Settings | null): Score[] {
  return useMemo(
    () => (conversations && settings ? scoreHistory(conversations, settings.priorities, settings.crutchWords) : []),
    [conversations, settings],
  );
}
