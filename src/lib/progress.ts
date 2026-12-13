/** The steps shown while a conversation is being processed, in order. */
export const STAGES = ["transcribing", "reading", "sections", "moments", "versions", "finishing", "patterns"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  transcribing: "Transcribing your words",
  reading: "Reading what you said",
  sections: "Splitting it into parts",
  moments: "Finding moments",
  versions: "Writing better versions",
  finishing: "Wrapping up",
  patterns: "Updating your patterns",
};

/** One line of the /api/analyze progress stream (NDJSON). */
export type ProgressEvent =
  | { type: "stage"; stage: Stage; moments?: number; stories?: number }
  | { type: "result"; data: unknown }
  | { type: "error"; error: string };
