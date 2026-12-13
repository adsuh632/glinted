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

/** A stretch of your words and roughly when it was said, in seconds from the start of the audio. */
export interface TimedSegment {
  start: number;
  end: number;
  text: string;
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
  /** Rough timestamps for the transcript, for jumping around in the audio. */
  timeline?: TimedSegment[];
  /** Audio was saved on this device (IndexedDB) when it was recorded. It may since have been deleted. */
  hasAudio?: boolean;
  /** Set when the AI analysis didn't come back. The words are still saved. */
  analysisError?: AnalysisError;
  /** The language you mostly spoke, as a BCP-47 tag like "es". Missing means English. */
  language?: string;
  /** Which set of samples this came from, so an older set can be swapped for the current one. */
  sampleVersion?: number;
}

export type AnalysisError = "not_configured" | "failed" | "offline" | "busy";

export type ThemePref = "system" | "light" | "dark";
export const PALETTES = ["lime"] as const;
export type Palette = (typeof PALETTES)[number];

/** How progress should feel, chosen in onboarding. */
export const PROGRESS_STYLES = ["bests", "direction", "hidden"] as const;
export type ProgressStyle = (typeof PROGRESS_STYLES)[number];

/** Onboarding answers, kept so "Change my answers" can start from them and focus suggestions can use them. */
export interface OnboardingAnswers {
  q1: string[];
  q2: string[];
}

/** One accepted focus change, for the timeline on the Speaking profile. */
export interface FocusChange {
  at: number;
  to: Priority;
  /** The priority it replaced, when there were already 3. */
  replaced?: Priority;
}

export interface Settings {
  onboarded: boolean;
  priorities: Priority[];
  crutchWords: string[];
  /** What the app calls you. Optional; stays on this device. */
  name: string;
  theme: ThemePref;
  palette: Palette;
  /** Delete recordings after this many days. 0 = never. */
  audioRetentionDays: AudioRetention;
  progressStyle: ProgressStyle;
  answers: OnboardingAnswers | null;
  /** "Not now" on a focus suggestion hides it until this time. */
  focusSnoozeUntil: number;
  focusHistory: FocusChange[];
  /** When you recorded a voice sample, or 0 if you haven't. The sample itself is in IndexedDB. */
  voiceEnrolledAt: number;
}

export const AUDIO_RETENTION = [7, 30, 0] as const;
export type AudioRetention = (typeof AUDIO_RETENTION)[number];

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
  palette: "lime",
  audioRetentionDays: 0,
  progressStyle: "bests",
  answers: null,
  focusSnoozeUntil: 0,
  focusHistory: [],
  voiceEnrolledAt: 0,
};
