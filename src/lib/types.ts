export const PRIORITIES = [
  "get-to-the-point",
  "setup-first",
  "name-the-feeling",
  "fewer-crutch-words",
  "wider-vocabulary",
  "pace",
] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SIGNALS = [
  "check-in",
  "repeat",
  "restart",
  "reset-phrase",
  "vague-feeling",
  "missing-setup",
  "late-point",
] as const;
export type Signal = (typeof SIGNALS)[number];

export const APPROACHES = ["setup-first", "name-the-feeling", "analogy"] as const;
export type Approach = (typeof APPROACHES)[number];

export interface Section {
  label: string;
  /** The speaker's exact words. Never edited. */
  text: string;
}

export interface Version {
  approach: Approach;
  text: string;
}

export interface Flag {
  id: string;
  priority: Priority;
  quote: string;
  sectionIndex: number;
  start: number;
  end: number;
  signal: Signal;
  why: string;
  missing: string;
  versions: Version[];
  /** Which version the user said "Sounds like me" to. */
  picked?: Approach;
}

export interface VagueWord {
  word: string;
  suggestions: string[];
}

/** Numbers computed on the client. Never from the AI. */
export interface ConversationMetrics {
  wordCount: number;
  wpm: number;
  uniqueRatio: number;
  timeToPointSec: number;
  /** crutch word -> count, total */
  crutchCounts: Record<string, number>;
  /** section label -> crutch word -> count */
  crutchBySection: Record<string, Record<string, number>>;
  feelingWords: string[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number; // epoch ms
  durationSec: number;
  transcript: string;
  sections: Section[];
  flags: Flag[];
  vagueWords: VagueWord[];
  pattern: string;
  metrics: ConversationMetrics;
  isSample?: boolean;
  /** How many voices the transcription heard. Only the main speaker (you) is analyzed. */
  speakers?: number;
  /** Recorded with the Chrome extension, on another site. */
  fromExtension?: boolean;
  /** Set when the AI analysis didn't come back. The words are still saved. */
  analysisError?: AnalysisError;
}

export type AnalysisError = "not_configured" | "failed" | "offline" | "busy";

export type ThemePref = "system" | "light" | "dark";
export const PALETTES = ["iris", "sorbet", "lime"] as const;
export type Palette = (typeof PALETTES)[number];

export interface Settings {
  onboarded: boolean;
  priorities: Priority[];
  crutchWords: string[];
  /** What the app calls you. Optional; stays on this device. */
  name: string;
  theme: ThemePref;
  palette: Palette;
}

export const DEFAULT_CRUTCH_WORDS = [
  "like",
  "um",
  "you know",
  "basically",
  "literally",
  "I guess",
];

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  priorities: [],
  crutchWords: DEFAULT_CRUTCH_WORDS,
  name: "",
  theme: "system",
  palette: "iris",
};
