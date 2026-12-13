// Shared by the background worker, offscreen page and popup.

export const DEFAULTS = {
  baseUrl: "https://glinted.vercel.app",
  priorities: ["get-to-the-point"],
  crutchWords: ["like", "um", "you know", "basically", "literally", "I guess"],
  hiddenSites: [],
  pending: [],
};

export async function getConfig() {
  const got = await chrome.storage.local.get(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...got };
}

export const STAGE_LABEL = {
  transcribing: "Transcribing your words",
  reading: "Reading what you said",
  sections: "Splitting it into parts",
  moments: "Finding moments",
  versions: "Writing better versions",
  finishing: "Wrapping up",
};
