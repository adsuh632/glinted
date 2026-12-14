import { buildSamples, SAMPLE_VERSION } from "./sample-data";
import { addConversations, getConversations, getSettings, removeSamples, saveSettings } from "./storage";
import type { Priority } from "./types";

/** Samples step aside once this many real conversations are recorded. */
export const REAL_TO_HIDE_SAMPLES = 3;

/**
 * Keeps samples tidy: an older sample set on this device is swapped for the current one, and
 * samples are removed automatically once you've recorded 3 real conversations.
 */
export function syncSamples() {
  const list = getConversations();
  const samples = list.filter((c) => c.isSample);
  if (!samples.length) return;
  if (list.filter((c) => !c.isSample).length >= REAL_TO_HIDE_SAMPLES) {
    removeSamples();
    return;
  }
  if (samples.some((c) => c.sampleVersion !== SAMPLE_VERSION)) {
    removeSamples();
    addConversations(buildSamples());
  }
}

/** Priorities for someone who jumps straight into the demo; the samples show a trend, a dip and a focus suggestion with these. */
const DEMO_PRIORITIES: Priority[] = ["get-to-the-point", "name-the-feeling", "fewer-crutch-words"];

/**
 * "Try the demo": skip setup and open Glinted with the samples already loaded. Someone new gets
 * a starter set of priorities (changeable in Settings); a returning user keeps theirs.
 */
export function startDemo() {
  const s = getSettings();
  if (!s.onboarded) saveSettings({ onboarded: true, priorities: s.priorities.length ? s.priorities : DEMO_PRIORITIES });
  if (!getConversations().some((c) => c.isSample)) addConversations(buildSamples());
}
