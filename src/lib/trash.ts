"use client";

import { useSyncExternalStore } from "react";
import { deleteAudio } from "./audio-store";
import { deleteConversation, getConversations, saveConversation } from "./storage";
import type { Conversation } from "./types";

/** How long "Undo" is offered before a deleted conversation's audio is removed for good. */
export const UNDO_MS = 5000;

interface Pending {
  conversation: Conversation;
  /** Where "Undo" should take you back to, if you were looking at it. */
  returnTo?: string;
  at: number;
  timer: ReturnType<typeof setTimeout>;
}

let pending: Pending | null = null;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

function finalize() {
  if (!pending) return;
  const id = pending.conversation.id;
  clearTimeout(pending.timer);
  pending = null;
  deleteAudio(id);
  notify();
}

/**
 * Takes the conversation out of the list right away and keeps a copy for 5 seconds so it
 * can be undone. After that, its audio is deleted too. If the page closes in between, the
 * orphaned audio is cleaned up on the next visit.
 */
export function trashConversation(c: Conversation, returnTo?: string) {
  finalize(); // only one undo at a time
  deleteConversation(c.id);
  pending = { conversation: c, returnTo, at: Date.now(), timer: setTimeout(finalize, UNDO_MS) };
  notify();
}

/** Puts the conversation back. Returns where to go, if anywhere. */
export function undoTrash(): string | undefined {
  if (!pending) return;
  const { conversation, returnTo, timer } = pending;
  clearTimeout(timer);
  pending = null;
  saveConversation(conversation);
  notify();
  return returnTo;
}

export function dismissTrash() {
  finalize();
}

export function useTrash() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => pending,
    () => null,
  );
}

/** The conversation to show after deleting one: the next one down, else the one above. */
export function neighborAfterDelete(id: string): Conversation | null {
  const list = getConversations();
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) return list[0] ?? null;
  return list[i + 1] ?? list[i - 1] ?? null;
}
