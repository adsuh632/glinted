import { computeMetrics } from "./metrics";
import type { Approach, Conversation, Flag, Priority, Section, Signal } from "./types";
import { DEFAULT_CRUTCH_WORDS } from "./types";

/**
 * Three sample conversations so reviewers can click through without recording.
 * Flags cover every priority; the UI only shows the ones matching the user's picks.
 */

type FlagInput = {
  section: number;
  quote: string;
  priority: Priority;
  signal: Signal;
  why: string;
  missing: string;
  versions: [string, string, string]; // setup-first, name-the-feeling, analogy
};

const ORDER: Approach[] = ["setup-first", "name-the-feeling", "analogy"];

function buildFlags(convId: string, sections: Section[], input: FlagInput[]): Flag[] {
  return input.map((f, i) => {
    const start = sections[f.section].text.indexOf(f.quote);
    if (start < 0) throw new Error(`Sample quote not found: ${f.quote}`);
    return {
      id: `${convId}-f${i + 1}`,
      priority: f.priority,
      quote: f.quote,
      sectionIndex: f.section,
      start,
      end: start + f.quote.length,
      signal: f.signal,
      why: f.why,
      missing: f.missing,
      versions: f.versions.map((text, j) => ({ approach: ORDER[j], text })),
    };
  });
}

function make(
  id: string,
  title: string,
  hoursAgo: number,
  durationSec: number,
  sections: Section[],
  flagInput: FlagInput[],
  vagueWords: Conversation["vagueWords"],
  pattern: string,
): Conversation {
  const flags = buildFlags(id, sections, flagInput);
  return {
    id,
    title,
    createdAt: Date.now() - hoursAgo * 3600_000,
    durationSec,
    transcript: sections.map((s) => s.text).join(" "),
    sections,
    flags,
    vagueWords,
    pattern,
    metrics: computeMetrics(sections, flags, durationSec, DEFAULT_CRUTCH_WORDS),
    isSample: true,
  };
}

export function buildSamples(): Conversation[] {
  const day: Section[] = [
    {
      label: "Setup",
      text: "So okay, funny thing, you know, the bus just didn't come. Like, I was standing there at the stop and it's, like, eight fifteen, and the app just keeps saying two minutes, two minutes, two minutes.",
    },
    {
      label: "What happened",
      text: "And then I was like, wait, let me back up. I had the interview at nine. It was the second round for the design internship, the one I really wanted. So I ended up running the whole way there, like basically a mile and a half, in shoes I definitely should not have worn. And I get there and I'm sweating and the receptionist is like, oh, they're running ten minutes late. So I literally ran for nothing. But I guess it gave me time to, you know, calm down a little.",
    },
    {
      label: "How it felt",
      text: "It was crazy. Like, it was just so... you know. I don't know. It was a lot. But then the interview actually went really well, so.",
    },
  ];

  const interview: Section[] = [
    {
      label: "The example",
      text: "Um, yeah, so basically, I think the best example is probably, um, last spring. I was in this design class and we had a group project, and it was, like, a redesign of the campus dining app.",
    },
    {
      label: "What I did",
      text: "And I kind of ended up leading it, I guess, because nobody else really wanted to. So I set up, like, weekly check-ins and I made a shared Figma file and I basically split the work up by screen. And there was a point where two people kind of stopped showing up, and I had to, you know, have that conversation with them, which was awkward.",
    },
    {
      label: "The takeaway",
      text: "But in the end we presented it to the actual dining services team and they liked it, and I think, like, the main thing I learned is that leading is mostly just making sure everyone knows what they're doing. So, yeah.",
    },
  ];

  const apartment: Section[] = [
    {
      label: "Setup",
      text: "Okay so you know how I've been looking for a place for next year? So me and Jordan found this one on State Street, and it was, like, perfect. Literally perfect.",
    },
    {
      label: "What happened",
      text: "And we went to see it, and the landlord was super nice, and we were like, okay, we'll take it. And then, um, he emails us the lease and the rent is like two hundred dollars more than the listing. Per person. And he's like, oh, the listing was old. So we basically had to, like, start over, and now we have, I guess, three weeks.",
    },
    {
      label: "How it felt",
      text: "It was so annoying. Like, honestly it was just a whole thing.",
    },
  ];

  return [
    make(
      "sample-day",
      "A day that didn't go as planned",
      2,
      68,
      day,
      [
        {
          section: 0,
          quote: "you know",
          priority: "setup-first",
          signal: "check-in",
          why: "“You know” came right after you jumped in, a sign you weren't sure they were following.",
          missing: "Where you were going, and why it mattered.",
          versions: [
            "I had an interview at nine, and the bus never showed.",
            "I was panicking. I really thought I'd blown it.",
            "It felt like running for a plane that's already boarding.",
          ],
        },
        {
          section: 1,
          quote: "wait, let me back up",
          priority: "get-to-the-point",
          signal: "restart",
          why: "You stopped to rewind because the interview, the reason any of this mattered, hadn't come up yet.",
          missing: "That you had a second-round interview at nine.",
          versions: [
            "So I had my second-round interview at nine, and I was counting on that bus.",
            "I was already nervous about the interview, and then the bus just didn't come.",
            "It's like the one morning you can't be late is the morning everything goes wrong.",
          ],
        },
        {
          section: 2,
          quote: "It was crazy",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "“Crazy” tells them it was intense, but not how it felt to you.",
          missing: "Whether you were panicked, frustrated or embarrassed.",
          versions: [
            "Showing up to an interview all sweaty, I was so embarrassed.",
            "Honestly I was panicked, and then kind of embarrassed walking in sweaty.",
            "It felt like taking a test right after sprinting there. My brain was still catching up.",
          ],
        },
        {
          section: 2,
          quote: "it was just so... you know",
          priority: "fewer-crutch-words",
          signal: "check-in",
          why: "You trailed off and handed the feeling to them to fill in.",
          missing: "The word you were reaching for.",
          versions: [
            "After all that running, I was just wiped.",
            "I was rattled, honestly. It took me a minute to feel normal.",
            "It was like my body showed up but my head was still at the bus stop.",
          ],
        },
        {
          section: 2,
          quote: "It was a lot",
          priority: "wider-vocabulary",
          signal: "vague-feeling",
          why: "“A lot” is a placeholder. They can't picture what was a lot.",
          missing: "What exactly piled up: the bus, the run, the wait.",
          versions: [
            "Between the bus, the run and the wait, it was overwhelming.",
            "I felt frazzled the whole time, until the interview actually started.",
            "It was like three bad mornings stacked into one.",
          ],
        },
      ],
      [
        { word: "crazy", suggestions: ["overwhelmed", "panicked", "frazzled"] },
        { word: "a lot", suggestions: ["overwhelming", "draining", "hectic"] },
      ],
      "You save the reason the story matters for the middle.",
    ),
    make(
      "sample-interview",
      "Interview: a time you led a project",
      26,
      72,
      interview,
      [
        {
          section: 2,
          quote: "the main thing I learned is that leading is mostly just making sure everyone knows what they're doing",
          priority: "get-to-the-point",
          signal: "late-point",
          why: "This is your answer, and it came in the last few seconds.",
          missing: "The point up front, so they could listen for the proof.",
          versions: [
            "For me, leading is making sure everyone knows what they're doing. The clearest time was a group project last spring.",
            "I learned leading is mostly about clarity, and honestly it felt good once everyone knew their part.",
            "Leading that project felt like being the group chat that keeps everyone on the same page.",
          ],
        },
        {
          section: 0,
          quote: "Um, yeah, so basically",
          priority: "fewer-crutch-words",
          signal: "reset-phrase",
          why: "Three fillers in a row while you found your footing. The interviewer hears hesitation first.",
          missing: "A clean first sentence.",
          versions: [
            "The best example is a group project from last spring.",
            "I'm actually proud of this one. Last spring I led a group project.",
            "Last spring I ended up as the glue on a group project.",
          ],
        },
        {
          section: 1,
          quote: "I guess",
          priority: "setup-first",
          signal: "check-in",
          why: "“I guess” undercuts the part where you stepped up and led.",
          missing: "That you chose to lead, and why.",
          versions: [
            "Nobody else stepped up, so I took the lead.",
            "Nobody else wanted it, and I was kind of excited to try leading.",
            "It was one of those moments where someone has to grab the wheel, so I did.",
          ],
        },
        {
          section: 1,
          quote: "which was awkward",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "You hinted this was hard but moved on before saying how you handled it.",
          missing: "How the conversation went and how you felt going in.",
          versions: [
            "Two people stopped showing up, so I talked to them directly. I was nervous, but it worked.",
            "I was dreading that talk, honestly, but I was relieved once it was done.",
            "It was like being the one who has to tell the group chat the plan changed.",
          ],
        },
      ],
      [
        { word: "awkward", suggestions: ["uncomfortable", "tense", "uneasy"] },
        { word: "liked it", suggestions: ["were impressed", "adopted it"] },
      ],
      "Your main point arrives at the end of the answer.",
    ),
    make(
      "sample-apartment",
      "The apartment story",
      218,
      49,
      apartment,
      [
        {
          section: 2,
          quote: "it was just a whole thing",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "“A whole thing” wraps the feeling up without saying what it was.",
          missing: "Were you angry at the landlord, or stressed about the deadline?",
          versions: [
            "We thought we were done, and now we have three weeks. I'm stressed.",
            "Honestly I felt kind of tricked, and now I'm stressed about the deadline.",
            "It's like getting to the front of the line and being told it's the wrong line.",
          ],
        },
        {
          section: 0,
          quote: "Literally perfect",
          priority: "wider-vocabulary",
          signal: "repeat",
          why: "You said “perfect” twice. Saying why it was perfect would land harder.",
          missing: "What made it perfect: the price, the location, the light.",
          versions: [
            "It was close to campus, cheap and had a huge kitchen.",
            "I was so excited about it. It was exactly what we wanted.",
            "It was the kind of place you'd make up if you were designing your dream apartment.",
          ],
        },
        {
          section: 1,
          quote: "basically had to, like, start over",
          priority: "fewer-crutch-words",
          signal: "reset-phrase",
          why: "Two fillers right at the most important turn of the story.",
          missing: "A clean beat on “we had to start over.”",
          versions: [
            "So we had to start over, with three weeks left.",
            "We had to start over, and I was crushed.",
            "Back to square one, with the clock running.",
          ],
        },
      ],
      [
        { word: "annoying", suggestions: ["frustrating", "infuriating", "maddening"] },
        { word: "a whole thing", suggestions: ["an ordeal", "a mess", "a hassle"] },
      ],
      "You name the feeling only at the very end, and keep it vague.",
    ),
  ];
}
