import { computeMetrics } from "./metrics";
import type { Approach, Conversation, Flag, Priority, Section, Signal } from "./types";
import { DEFAULT_CRUTCH_WORDS } from "./types";

/**
 * Twelve sample conversations over the last three weeks (stories to friends, pitches, research
 * meetings), so the demo can show a score trend, a personal best, a dip and a focus suggestion
 * without recording. Flags cover every priority; the UI only shows the ones matching your picks.
 * Bump SAMPLE_VERSION when they change, so older copies on a device get swapped out.
 */
export const SAMPLE_VERSION = 2;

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
    sampleVersion: SAMPLE_VERSION,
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
      16 * 24 + 2,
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
      18 * 24 + 3,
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
      20 * 24 + 1,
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
    make(
      "sample-lab1",
      "Explaining my research in lab meeting",
      14 * 24 + 4,
      44,
      [
        {
          label: "Background",
          text: "Um, so basically, okay, so the thing about my project is, like, we've been looking at how students use, like, the dining app, and there's a lot of, um, different stuff going on, and I guess it's kind of a whole thing.",
        },
        {
          label: "Findings",
          text: "Wait, let me back up. So we did interviews, like twelve of them, and basically people said it was confusing. Like, literally everyone said the menu was weird. So, um, yeah.",
        },
        {
          label: "The point",
          text: "So I guess the main thing is that the menu page needs to be redesigned first, before anything else.",
        },
      ],
      [
        {
          section: 2,
          quote: "the menu page needs to be redesigned first, before anything else",
          priority: "get-to-the-point",
          signal: "late-point",
          why: "This is what you wanted the lab to decide, and it came last.",
          missing: "The recommendation first, so they could judge the evidence against it.",
          versions: [
            "I think we should redesign the menu page first. Here's why: twelve interviews, same complaint.",
            "I'm pretty convinced the menu page has to come first, and I was surprised how unanimous it was.",
            "The menu is the front door. Everyone in our interviews got stuck right there.",
          ],
        },
        {
          section: 1,
          quote: "Wait, let me back up",
          priority: "fewer-crutch-words",
          signal: "restart",
          why: "You rewound because the lab didn't know what the interviews were for yet.",
          missing: "What question the interviews were answering.",
          versions: [
            "We interviewed twelve students to find out why they avoid the app.",
            "I was curious why nobody uses the app, so we asked twelve students.",
            "We wanted to know why the app sits on everyone's phone unopened, so we asked.",
          ],
        },
        {
          section: 0,
          quote: "Um, so basically, okay, so",
          priority: "fewer-crutch-words",
          signal: "reset-phrase",
          why: "Four fillers before the first real word. The room waits for you to start.",
          missing: "A clean first sentence.",
          versions: [
            "My project looks at how students use the dining app.",
            "I'm excited about this one: we've been studying the dining app.",
            "Think of the dining app as a store most students walk past.",
          ],
        },
        {
          section: 0,
          quote: "the thing about my project is",
          priority: "setup-first",
          signal: "missing-setup",
          why: "You jumped into the project before saying what question it answers.",
          missing: "Who you studied and what you wanted to learn.",
          versions: [
            "We're trying to learn why students avoid the dining app, so we talked to them.",
            "I care about this because I avoid the app too, and I wanted to know why.",
            "It's like asking why a shortcut nobody takes is still on the map.",
          ],
        },
        {
          section: 0,
          quote: "it's kind of a whole thing",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "“A whole thing” hides what's actually hard about it.",
          missing: "Whether it's messy, surprising or frustrating.",
          versions: [
            "It's messier than I expected.",
            "Honestly it's been frustrating, because every answer opens a new question.",
            "It's like pulling one thread and the whole sweater moves.",
          ],
        },
      ],
      [
        { word: "a whole thing", suggestions: ["convoluted", "an ordeal", "a tangle"] },
        { word: "weird", suggestions: ["disconcerting", "counterintuitive", "confusing"] },
      ],
      "Your recommendation comes after the evidence.",
    ),
    make(
      "sample-chicago",
      "A weekend in Chicago",
      12 * 24 + 6,
      38,
      [
        { label: "Setup", text: "So last weekend my roommate and I took the train to Chicago for her birthday." },
        {
          label: "What happened",
          text: "We went to the art museum and then, like, this tiny jazz bar her cousin told us about. The music was amazing, and we stayed way later than we planned, so we basically missed the last train and had to wait two hours at the station.",
        },
        { label: "How it felt", text: "It was a lot. But honestly I was happy we went, even with the train thing." },
      ],
      [
        {
          section: 2,
          quote: "It was a lot",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "“A lot” tells them it was big, not how it felt.",
          missing: "Whether you were exhausted, giddy, or both.",
          versions: [
            "We got home at three, completely wiped.",
            "I was exhausted, but in the best way.",
            "It was like a whole trip squeezed into one night.",
          ],
        },
      ],
      [{ word: "a lot", suggestions: ["exhilarating", "draining", "hectic"] }],
      "You set the scene well, then the feeling stays vague.",
    ),
    make(
      "sample-pitch1",
      "Pitching the study-group app",
      10 * 24 + 2,
      31,
      [
        { label: "The pitch", text: "Um, yeah, so basically our app helps students find study groups for the same class." },
        {
          label: "Why",
          text: "Right now people just post in, like, the class group chat and nobody answers. We tested it with forty students and most of them, you know, joined a group in the first week.",
        },
        { label: "The ask", text: "So we're looking for, I guess, feedback on whether to launch it campus-wide this fall." },
      ],
      [
        {
          section: 0,
          quote: "Um, yeah, so basically",
          priority: "fewer-crutch-words",
          signal: "reset-phrase",
          why: "The first thing they hear is you finding your footing.",
          missing: "The pitch in the very first breath.",
          versions: [
            "Our app finds you a study group for your exact class.",
            "I'm proud of this: our app gets students into study groups fast.",
            "It's a matchmaker, but for study groups.",
          ],
        },
        {
          section: 1,
          quote: "you know",
          priority: "fewer-crutch-words",
          signal: "check-in",
          why: "Right before your best number, you checked whether they were with you.",
          missing: "Confidence in the result.",
          versions: [
            "Most of them joined a group in the first week.",
            "We were thrilled: most of them joined a group in week one.",
            "It worked like a good icebreaker. Most joined in week one.",
          ],
        },
      ],
      [],
      "Strong numbers, soft delivery.",
    ),
    make(
      "sample-lab2",
      "Lab meeting: survey results",
      8 * 24 + 5,
      35,
      [
        { label: "The point", text: "Short version: students skip the dining app because the menu loads too slowly." },
        {
          label: "What we found",
          text: "We timed it on twelve phones. The menu took eight seconds on average, and most people gave up after five. I was surprised, because we'd assumed the layout was the problem, but basically it was speed all along.",
        },
        { label: "Next step", text: "So I'd like us to fix the loading before we touch the design." },
      ],
      [],
      [],
      "You lead with the point now.",
    ),
    make(
      "sample-sam",
      "Catching up with Sam",
      6 * 24 + 3,
      30,
      [
        { label: "Setup", text: "Remember Sam from my design class? We finally got coffee on Thursday, after a whole semester of saying we would." },
        {
          label: "What happened",
          text: "She told me she's leaving for Lisbon in January to work at a small studio, and she asked if I'd want to visit. I was genuinely thrilled for her, and a little jealous, honestly.",
        },
        { label: "Why it mattered", text: "It made me take a candid look at what I want to do after graduation." },
      ],
      [],
      [],
      "Setup, story, feeling, in that order.",
    ),
    make(
      "sample-pitch2",
      "Two-minute pitch practice",
      4 * 24 + 5,
      32,
      [
        { label: "The pitch", text: "StudyCircle matches you with a study group for your exact class in under a minute." },
        {
          label: "Why it works",
          text: "Group chats are noisy, so questions get buried. In our pilot, thirty-one of forty students joined a group in their first week, and their quiz scores rose by about ten percent.",
        },
        {
          label: "The ask",
          text: "We'd love your help launching it campus-wide this fall. It's a small change with a substantial payoff, and I'm confident it'll stick.",
        },
      ],
      [],
      [],
      "Point first, proof second, ask last.",
    ),
    make(
      "sample-advisor",
      "Research update for my advisor",
      3 * 24 + 1,
      40,
      [
        {
          label: "Update",
          text: "So, you know, the survey went out last week, and, um, we got, you know, more responses than I expected.",
        },
        {
          label: "Results",
          text: "And the main thing, well, actually, wait, let me start over. People mostly use the app at lunch, you know, and the slow menu is, you know, the biggest complaint. And then, sorry, I mean, the other thing is that, you know, nobody uses the favorites feature.",
        },
        { label: "Next", text: "So I think the plan is to, you know, fix speed first. Presenting it was a lot, honestly." },
      ],
      [
        {
          section: 1,
          quote: "wait, let me start over",
          priority: "fewer-crutch-words",
          signal: "restart",
          why: "You started on the main result, then stopped to rebuild the sentence.",
          missing: "One clean sentence with the main finding.",
          versions: [
            "The main finding: people use the app at lunch, and the slow menu is the top complaint.",
            "I was relieved by this one: lunch is when people use it, and speed is the complaint.",
            "Lunch is rush hour for the app, and the menu is the traffic jam.",
          ],
        },
        {
          section: 1,
          quote: "sorry, I mean",
          priority: "fewer-crutch-words",
          signal: "restart",
          why: "A second restart in the same answer, right before your second finding.",
          missing: "A pause, then the next point.",
          versions: [
            "Second: nobody uses the favorites feature.",
            "The second thing surprised me: nobody uses favorites.",
            "Favorites is a room nobody walks into.",
          ],
        },
        {
          section: 0,
          quote: "you know",
          priority: "fewer-crutch-words",
          signal: "check-in",
          why: "Your first words were a check-in, before there was anything to check.",
          missing: "A confident opening.",
          versions: [
            "The survey went out last week, and we got more responses than I expected.",
            "Good news: the survey got more responses than I expected.",
            "The survey pulled in more people than I'd hoped.",
          ],
        },
        {
          section: 0,
          quote: "the survey went out last week",
          priority: "setup-first",
          signal: "missing-setup",
          why: "You started with the survey before saying which question it was meant to answer.",
          missing: "What the survey was for.",
          versions: [
            "To find out when and why students use the dining app, we sent a survey last week.",
            "I've been eager to share this: we surveyed students about the dining app.",
            "We sent out a survey to take the app's temperature.",
          ],
        },
        {
          section: 2,
          quote: "Presenting it was a lot",
          priority: "name-the-feeling",
          signal: "vague-feeling",
          why: "“A lot” stands in for how presenting actually felt.",
          missing: "Whether you were nervous, rushed or unsure.",
          versions: [
            "I was nervous presenting this, honestly.",
            "Honestly, I was anxious the whole time I was presenting.",
            "Presenting felt like talking with the floor tilting a little.",
          ],
        },
      ],
      [{ word: "a lot", suggestions: ["nerve-racking", "daunting", "unnerving"] }],
      "Nerves showed up as “you know”.",
    ),
    make(
      "sample-mom",
      "Telling Mom about the internship",
      34,
      33,
      [
        { label: "The news", text: "Mom, I got the design internship at Northwind, the one I interviewed for in the fall." },
        {
          label: "What happened",
          text: "They called this morning while I was walking to class. The recruiter said my portfolio review was the most compelling they'd seen this round, and that the case study on the dining app was pivotal.",
        },
        {
          label: "How it feels",
          text: "I'm so relieved, and a little apprehensive about moving to Seattle for the summer. But mostly I'm proud of myself.",
        },
      ],
      [],
      [],
      "News first, then why it matters to you.",
    ),
    make(
      "sample-final",
      "Final pitch run-through",
      3,
      37,
      [
        { label: "The pitch", text: "StudyCircle puts every student in a study group for their exact class within a day of the semester starting." },
        {
          label: "Why now",
          text: "Class group chats are chaotic, so the students who need help most stay quiet. In our pilot, thirty-one of forty students joined a group in their first week, and the quieter ones told us they finally felt comfortable asking questions.",
        },
        {
          label: "The ask",
          text: "We're asking for a meticulous launch this fall, starting with three large intro courses. I'm excited, and I'm confident it's a plausible first step.",
        },
      ],
      [],
      [],
      "Your clearest pitch yet.",
    ),
  ];
}
