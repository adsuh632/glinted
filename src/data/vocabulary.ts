/**
 * Your vocabulary list. Glinted suggests these words when they fit, in the AI's rewrites and
 * suggestions and in "Words to try" and "Word of the day".
 *
 * Add your own: one per line, as
 *   word | the vague word or phrase it replaces | a short meaning
 * The meaning is optional. Lines starting with # are ignored. Paste as many as you like.
 */
export const VOCABULARY_TEXT = `
# Feelings
apprehensive | nervous | uneasy about what's coming
elated | so happy | thrilled, lifted up
disheartened | bummed | losing hope or energy
exasperated | annoyed | out of patience
ambivalent | mixed feelings | pulled two ways at once
indignant | mad | angry at something unfair
mortified | embarrassed | deeply embarrassed
crestfallen | disappointed | suddenly let down
overwhelmed | it was a lot | too much at once
relieved | it was fine | the worry lifted
# Describing things
disconcerting | weird | unsettling, throws you off
exhilarating | exciting | thrilling in a rush
tedious | boring | slow and repetitive
frenetic | crazy | wild and hurried
chaotic | a mess | without any order
pivotal | important | the turning point
nuanced | complicated | with subtle layers
meticulous | careful | attentive to every detail
substantial | a lot | large and meaningful
negligible | not a big deal | too small to matter
precarious | sketchy | unstable, could go wrong
serendipitous | lucky | a happy accident
# Describing people
candid | honest | open and direct
gracious | nice | kind and generous
dismissive | rude | brushing you off
resilient | strong | bounces back
# Talking about ideas
compelling | convincing | hard to argue with
plausible | makes sense | believable
untenable | doesn't work | can't hold up
counterintuitive | weird | the opposite of what you'd expect
`;

export interface VocabWord {
  word: string;
  insteadOf: string;
  meaning: string | null;
}

export const VOCABULARY: VocabWord[] = VOCABULARY_TEXT.split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => {
    const [word, insteadOf = "", meaning = ""] = l.split("|").map((x) => x.trim());
    return { word, insteadOf, meaning: meaning || null };
  })
  .filter((v) => v.word && v.insteadOf);

/** The list as prompt lines for the AI. */
export function vocabularyForPrompt(max = 120) {
  return VOCABULARY.slice(0, max)
    .map((v) => `- ${v.word} (instead of "${v.insteadOf}")`)
    .join("\n");
}
