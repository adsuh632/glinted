"use client";

import type { AdmiredSpeaker } from "./admire";
import { useSyncExternalStore } from "react";
import { clearAudio } from "./audio-store";
import type { PatternsResponse } from "./patterns-schema";
import { DEFAULT_SETTINGS, PALETTES, type Conversation, type Settings } from "./types";

/**
 * Everything lives in this browser's localStorage. No database, no accounts.
 * Every read and write is wrapped so private mode or a full disk can't crash the app.
 */
/**
 * Two spaces on one device: your own account, and the demo ("Try the demo"), which holds the
 * sample conversations. Each has its own keys, so nothing done in one shows up in the other.
 */
export const SPACE_KEY = "glinted.space";
export function inDemo(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(SPACE_KEY) === "demo";
  } catch {
    return false;
  }
}
const k = (key: string) => (inDemo() ? key.replace("glinted.", "glinted.demo.") : key);
const KEYS = {
  get settings() { return k("glinted.settings.v1"); },
  get conversations() { return k("glinted.conversations.v1"); },
  get patterns() { return k("glinted.patterns.v1"); },
  get chat() { return k("glinted.chat.v1"); },
  get admired() { return k("glinted.admired.v1"); },
};

type Listener = () => void;
const listeners = new Set<Listener>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value as T;
    const value = raw ? (JSON.parse(raw) as T) : fallback;
    cache.set(key, { raw, value });
    return value;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
    return true;
  } catch {
    return false;
  }
}

function subscribe(l: Listener) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === SPACE_KEY || Object.values(KEYS).includes(e.key as never)) l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: Conversation[] = [];

// ---- Settings ----
/** Stored settings over the defaults. Lime is the only palette now, so any older choice (Iris, Sorbet) becomes Lime. */
function withDefaults(src: Partial<Settings>): Settings {
  const s = { ...DEFAULT_SETTINGS, ...src };
  if (!PALETTES.includes(s.palette)) s.palette = DEFAULT_SETTINGS.palette;
  return s;
}

export function getSettings(): Settings {
  return withDefaults(read<Partial<Settings>>(KEYS.settings, DEFAULT_SETTINGS));
}
let settingsSnap: { src: unknown; value: Settings } | null = null;
function settingsSnapshot(): Settings {
  const src = read<Partial<Settings>>(KEYS.settings, DEFAULT_SETTINGS);
  if (!settingsSnap || settingsSnap.src !== src) {
    settingsSnap = { src, value: withDefaults(src) };
  }
  return settingsSnap.value;
}
export function saveSettings(patch: Partial<Settings>) {
  return write(KEYS.settings, { ...getSettings(), ...patch });
}

// ---- Conversations (newest first) ----
export function getConversations(): Conversation[] {
  return read<Conversation[]>(KEYS.conversations, EMPTY);
}
export function saveConversation(c: Conversation) {
  const rest = getConversations().filter((x) => x.id !== c.id);
  return write(
    KEYS.conversations,
    [c, ...rest].sort((a, b) => b.createdAt - a.createdAt),
  );
}
export function updateConversation(id: string, fn: (c: Conversation) => Conversation) {
  return write(
    KEYS.conversations,
    getConversations().map((c) => (c.id === id ? fn(c) : c)),
  );
}
export function deleteConversation(id: string) {
  return write(
    KEYS.conversations,
    getConversations().filter((c) => c.id !== id),
  );
}
export function addConversations(list: Conversation[]) {
  const ids = new Set(list.map((c) => c.id));
  return write(
    KEYS.conversations,
    [...list, ...getConversations().filter((c) => !ids.has(c.id))].sort(
      (a, b) => b.createdAt - a.createdAt,
    ),
  );
}
export function removeSamples() {
  return write(
    KEYS.conversations,
    getConversations().filter((c) => !c.isSample),
  );
}

/** Switch between your own account and the demo. Everything reading storage re-renders. */
export function setSpace(demo: boolean, notify = true) {
  try {
    if (demo) window.localStorage.setItem(SPACE_KEY, "demo");
    else window.localStorage.removeItem(SPACE_KEY);
  } catch {
    /* ignore */
  }
  cache.clear();
  settingsSnap = null;
  if (notify) listeners.forEach((l) => l());
}
/** Has your own account (not the demo) done the survey? Read the same way from either space. */
export function ownOnboarded(): boolean {
  try {
    return !!JSON.parse(window.localStorage.getItem("glinted.settings.v1") || "{}").onboarded;
  } catch {
    return false;
  }
}
export function useOwnOnboarded(): boolean | null {
  return useSyncExternalStore(subscribe, ownOnboarded, () => null);
}
export function useDemo(): boolean {
  return useSyncExternalStore(subscribe, inDemo, () => false);
}

export function deleteAllData() {
  // Audio lives in one store for both spaces; the demo has none of its own.
  if (!inDemo()) clearAudio();
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  cache.clear();
  settingsSnap = null;
  listeners.forEach((l) => l());
}

// ---- AI pattern cards cache (keyed by a hash of the numbers that produced them) ----
export interface PatternsCache {
  key: string;
  at: number;
  data: PatternsResponse | null;
  error?: string;
}
export function getPatternsCache(): PatternsCache | null {
  return read<PatternsCache | null>(KEYS.patterns, null);
}
export function savePatternsCache(c: PatternsCache) {
  return write(KEYS.patterns, c);
}

// ---- Ask Glinted: the current chat ----
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  /** Set on an assistant message that didn't finish. */
  error?: string;
}
const NO_CHAT: ChatMessage[] = [];
export function getChat(): ChatMessage[] {
  return read<ChatMessage[]>(KEYS.chat, NO_CHAT);
}
export function saveChat(messages: ChatMessage[]) {
  return write(KEYS.chat, messages);
}

// ---- Speakers you admire: pointers from a pasted transcript ----
const NO_ADMIRED: AdmiredSpeaker[] = [];
export function getAdmired(): AdmiredSpeaker[] {
  return read<AdmiredSpeaker[]>(KEYS.admired, NO_ADMIRED);
}
export function saveAdmired(list: AdmiredSpeaker[]) {
  return write(KEYS.admired, list);
}
export function useAdmired(): AdmiredSpeaker[] | null {
  return useSyncExternalStore(subscribe, getAdmired, () => null);
}

// ---- React hooks ----
// The server render has no localStorage, so hooks return `null` until hydrated.
export function useSettings(): Settings | null {
  return useSyncExternalStore(subscribe, settingsSnapshot, () => null);
}
export function useConversations(): Conversation[] | null {
  return useSyncExternalStore(subscribe, getConversations, () => null);
}
export function useChat(): ChatMessage[] | null {
  return useSyncExternalStore(subscribe, getChat, () => null);
}
export function usePatternsCache(): PatternsCache | null {
  return useSyncExternalStore(subscribe, getPatternsCache, () => null);
}
