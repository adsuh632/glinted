import type { Approach, Priority, Signal } from "./types";

export const PRIORITY_INFO: Record<
  Priority,
  { label: string; description: string; tip: string }
> = {
  "get-to-the-point": {
    label: "Get to the point",
    description: "Say the main thing early, then fill in the rest.",
    tip: "Lead with the one sentence you'd keep if you could only say one.",
  },
  "setup-first": {
    label: "Give the setup first",
    description: "Who, where and why, before the main point.",
    tip: "Start with who was there, where you were and why it mattered.",
  },
  "name-the-feeling": {
    label: "Name the feeling",
    description: "Say how it felt, not just that it was “crazy.”",
    tip: "Swap one vague word for the actual feeling: anxious, relieved, stuck.",
  },
  "fewer-crutch-words": {
    label: "Fewer crutch words",
    description: "Notice “like,” “um” and “you know” without overthinking.",
    tip: "When you feel a “you know” coming, pause instead. Silence reads as confidence.",
  },
  "wider-vocabulary": {
    label: "Wider vocabulary",
    description: "Find the more specific word, in your own voice.",
    tip: "Pick one new word this week and use it twice in a real conversation.",
  },
  pace: {
    label: "Pace",
    description: "Track how fast you talk, if speed matters to you.",
    tip: "Slow down on the sentence that matters most.",
  },
};

export const SIGNAL_LABEL: Record<Signal, string> = {
  "check-in": "Check-in",
  repeat: "Repeat",
  restart: "Restart",
  "reset-phrase": "Reset phrase",
  "vague-feeling": "Vague feeling",
  "missing-setup": "Missing setup",
  "late-point": "Late point",
};

/**
 * What each kind of flag means, in one line, plus its tag color. Hues are kept away from
 * the blue accent, which stays reserved for the underline itself.
 */
export const SIGNAL_INFO: Record<Signal, { meaning: string; hue: string }> = {
  "check-in": { meaning: "A “you know?” or “right?” to check they’re still following.", hue: "#0f9d8a" },
  repeat: { meaning: "Saying the same thing again instead of adding a new detail.", hue: "#c98a00" },
  restart: { meaning: "Stopping mid-sentence to back up and start over.", hue: "#e0672b" },
  "reset-phrase": { meaning: "A run of filler while you find your footing, like “um, yeah, so basically.”", hue: "#8b5cf6" },
  "vague-feeling": { meaning: "A placeholder like “crazy” or “a whole thing” where the real feeling goes.", hue: "#db2777" },
  "missing-setup": { meaning: "Jumping in before saying who was there, where, or why it mattered.", hue: "#16a34a" },
  "late-point": { meaning: "The main point arrives at the very end, after the listener has waited.", hue: "#dc4040" },
};

export const APPROACH_LABEL: Record<Approach, string> = {
  "setup-first": "Setup first",
  "name-the-feeling": "Name the feeling",
  analogy: "Analogy",
};
