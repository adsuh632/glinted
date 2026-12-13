import type { OnboardingAnswers, Priority, ProgressStyle } from "./types";
import { PRIORITIES } from "./types";

/** The three onboarding questions. Each answer points at the priorities it suggests. */
export interface Option {
  id: string;
  label: string;
  /** Short form for "Because you said: …". */
  short: string;
  priorities: Priority[];
}

export const Q1 = {
  id: "q1" as const,
  title: "When someone explains something really well, what impresses you most?",
  hint: "Pick any.",
  options: [
    { id: "fast", label: "They get to the point fast", short: "they get to the point fast", priorities: ["get-to-the-point"] },
    { id: "picture", label: "They paint a picture: feelings, analogies, details", short: "they paint a picture", priorities: ["name-the-feeling", "wider-vocabulary"] },
    { id: "smooth", label: "They sound smooth and confident", short: "they sound smooth and confident", priorities: ["fewer-crutch-words"] },
    { id: "word", label: "They find the exact right word", short: "they find the exact right word", priorities: ["wider-vocabulary"] },
  ] satisfies Option[],
};

export const Q2 = {
  id: "q2" as const,
  title: "After a conversation, what would make you think “that went well”?",
  hint: "Pick any.",
  options: [
    { id: "nofollowup", label: "They got it without follow-up questions", short: "they got it without follow-up questions", priorities: ["setup-first"] },
    { id: "fewer", label: "I said it in fewer words", short: "you said it in fewer words", priorities: ["get-to-the-point"] },
    { id: "noblank", label: "I didn't blank or ramble", short: "you didn't blank or ramble", priorities: ["fewer-crutch-words"] },
    { id: "felt", label: "I named how I actually felt", short: "you named how you actually felt", priorities: ["name-the-feeling"] },
  ] satisfies Option[],
};

export const Q3 = {
  title: "How should your progress feel?",
  hint: "Pick one. You can change it later in Settings.",
  options: [
    { id: "bests" as ProgressStyle, label: "Personal bests", body: "A score, compared only to your own past." },
    { id: "direction" as ProgressStyle, label: "Just up or down", body: "No number. Only “better than your average” or not." },
    { id: "hidden" as ProgressStyle, label: "Hidden unless I ask", body: "The score stays behind a “Show score” link." },
  ],
};

const ALL: Option[] = [...Q1.options, ...Q2.options];

/** Votes per priority from the answers, highest first (ties keep the usual order). */
export function tally(a: OnboardingAnswers | null): { priority: Priority; votes: number; because: string }[] {
  if (!a) return [];
  const picked = ALL.filter((o) => a.q1.includes(o.id) || a.q2.includes(o.id));
  return PRIORITIES.map((p) => {
    const from = picked.filter((o) => o.priorities.includes(p));
    return { priority: p, votes: from.length, because: from[0]?.short ?? "" };
  })
    .filter((x) => x.votes > 0)
    .sort((x, y) => y.votes - x.votes || PRIORITIES.indexOf(x.priority) - PRIORITIES.indexOf(y.priority));
}

/** "Because you said: they paint a picture." for each suggested priority. */
export function reasonsFrom(a: OnboardingAnswers | null): Partial<Record<Priority, string>> {
  const out: Partial<Record<Priority, string>> = {};
  for (const t of tally(a)) out[t.priority] = `Because you said: ${t.because}.`;
  return out;
}
