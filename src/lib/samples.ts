import { buildSamples, SAMPLE_VERSION } from "./sample-data";
import { addConversations, getConversations, removeSamples } from "./storage";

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
