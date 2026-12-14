import { buildSamples, SAMPLE_VERSION } from "./sample-data";
import { addConversations, getConversations, getSettings, inDemo, removeSamples, saveSettings, setSpace } from "./storage";
import type { Priority } from "./types";

/**
 * Samples live only in the demo. There, an older sample set is swapped for the current one (and
 * put back if removed). Your own account stays clean: any samples left there from before are removed.
 */
export function syncSamples() {
  const samples = getConversations().filter((c) => c.isSample);
  if (!inDemo()) {
    if (samples.length) removeSamples();
    return;
  }
  if (!samples.length || samples.some((c) => c.sampleVersion !== SAMPLE_VERSION)) {
    removeSamples();
    addConversations(buildSamples());
  }
}

/** The demo's priorities; the samples show a score trend, personal bests and a dip with these. */
const DEMO_PRIORITIES: Priority[] = ["get-to-the-point", "name-the-feeling", "fewer-crutch-words"];

/** "Try the demo": switch to the demo space, with setup done and the samples loaded. Your own account is untouched. */
export function startDemo() {
  setSpace(true);
  if (!getSettings().onboarded) saveSettings({ onboarded: true, priorities: DEMO_PRIORITIES });
  syncSamples();
}

/**
 * "Get started" / "Open Glinted": leave the demo for your own account, always through the survey
 * (pre-filled with your answers if you've done it before), then Home. Listeners aren't told about
 * the switch until the survey page renders, so the "not set up yet" redirect can't fire mid-switch.
 */
export function openOwnAccount(push: (href: string) => void) {
  setSpace(false, false);
  push("/onboarding");
}
