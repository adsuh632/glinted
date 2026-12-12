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

export const APPROACH_LABEL: Record<Approach, string> = {
  "setup-first": "Setup first",
  "name-the-feeling": "Name the feeling",
  analogy: "Analogy",
};
