# Build log

A running record of key decisions, dead ends and prompts, for the presentation.

## Step 1: Scaffold, layout shell, sidebar, routing, local storage, sample data

**Prompt:** the full build brief (product, principle, stack, screens, AI contract, pattern engine, build order).

**Read the Figma file first.** Pulled the Wireframes page through the Figma connection: pill states, Home,
Conversation recap, Moment drawer, Insights. Matched the layout from it: 240px gray sidebar, white cards,
blue-tint "N moments" chips, and a black selected "Sounds like me ✓" button.

**Decisions**
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind 4, plus `zod` and `@anthropic-ai/sdk` installed for later steps.
- **Turned off `cacheComponents`.** The Next 16 template enables it, and it failed the build because the
  shell reads the URL during prerender. Every screen reads from localStorage anyway, so prerendering adds nothing.
- **Storage:** `localStorage` behind one module (`src/lib/storage.ts`). Every read and write is in try/catch.
  React reads it via `useSyncExternalStore`, so all screens update the moment something is saved, and the
  server render shows skeletons instead of guessing.
- **Flags are filtered at display time** by the user's current priorities (`visibleFlags`). Sample
  conversations carry flags for every priority, so whatever a reviewer picks in onboarding, they see
  relevant moments, and changing priorities in Settings updates every screen instantly.
- **Time-to-point is computed on the client, without the AI:** the point is where a "late-point" flag starts
  or, if there isn't one, the start of the second section. Converted to seconds using the speaking rate.
- **Samples are opt-in** ("Try a sample" on Home) and labeled "Sample", so a reviewer's real
  recordings are never mixed up with demo data.
- **Nav follows the brief** (Speaking profile) rather than the wireframe's "Word bank".
- **Sidebar privacy card** says "Saved on this device only" plus "Transcripts go to the AI for analysis and
  aren't stored there", so the copy stays accurate.
- **Product name: glinted.** Started as the working name "Replay"; renamed after the user chose "glinted". It lives in one constant (`src/lib/brand.ts`), in lowercase to match how it was given.

**What didn't work**
- `npm install` failed on a root-owned npm cache (`EACCES`). Worked around it with a temporary cache folder
  rather than changing permissions on the machine.
- The first sample durations (2:14 from the wireframe) gave an unrealistic 68 wpm for the text length.
  Shortened them to match a normal ~130 wpm speaking rate.

**Later decisions**
- Repo creation and Vercel deploy will be done by the user (step 10 becomes: README and deploy instructions).

## Step 2: Onboarding priority picker and Settings

**Prompt:** "go". The user also named the product "glinted" and chose to create the repo and deploy themselves.

**Decisions**
- **One shared `PriorityPicker`** for onboarding and Settings, so the two can't drift apart. Each card is a
  toggle button (`aria-pressed`) with a one-line description.
- **Pick order matters.** The badge on each picked card shows 1, 2, 3, and the first pick is the
  "top priority" that drives this week's focus on Home. This answers "which is my top priority?" without adding
  a ranking step.
- **The 1–3 limit is shown, not scolded.** At 3, unpicked cards fade and won't select, with a tooltip saying to
  unpick one to swap. Settings won't let you remove the last priority. There are no error messages for either.
- **Settings saves instantly** with a small "Saved" confirmation, announced to screen readers through a live region. There's no Save button to forget.
- **Crutch words:** add with Enter, remove with a labeled ✕, catch duplicates, and "Reset to defaults" appears
  only once the list has changed. Plan for step 6: count crutch words from the stored transcripts with the
  *current* list, so edits apply to past conversations too.
- **Delete all data** uses an inline two-step confirm that names how many conversations will go. Afterwards
  the app returns to onboarding automatically, because settings are gone.
- **Add or remove samples** from Settings too, so a reviewer can reset the demo.
- **Privacy copy** is repeated on onboarding and on the data section, worded the same way as the sidebar.

## Step 3: Recording pill, Web Speech transcription and paste fallback

**Prompt:** "go".

**Decisions**
- **One recorder for the whole app.** `RecorderProvider` lives in the shell and holds a small state machine:
  idle → starting → listening → processing → saved / empty / error. The pill, the Space shortcut, the Home
  buttons and the paste dialog all drive the same machine, so there's one save path.
- **Space works two ways:** hold it to talk (push-to-talk, release to save), or tap it to start and tap
  again to stop. Holding Space through a whole interview isn't realistic, so the tap mode is what makes the
  shortcut usable. A tap is under 400ms.
- **Space is ignored while typing** in a field, in the paste dialog, or on a button reached with the keyboard,
  where Space should press the button. A button or link you just *clicked* doesn't block it. Found that
  by thinking through "click a sidebar link, then hold Space". The first version swallowed the shortcut there.
- **The waveform follows the real microphone volume** (Web Audio `AnalyserNode`, RMS, smoothed). Bars are
  updated directly in the DOM every frame instead of through React state, so there are no 60fps re-renders.
  Each bar has a fixed weight plus a slight wobble so it reads as a voice, not an equalizer. No audio is
  recorded or sent anywhere; the mic stream is only measured.
- **Chrome ends speech recognition after a pause.** The transcriber restarts quietly if it ends while
  you're still recording, and on stop it waits up to 1.5s for the last words to arrive.
- **Hover controls also work without a mouse.** ✕ and ■ appear on hover, on keyboard focus, and always on
  touch screens (`@media (hover: none)`).
- **"Saved · N moments · Open" lasts 3 seconds**, but pauses while the pointer or focus is on it, so
  nobody loses the Open link mid-read (WCAG timing).
- **Every failure has a specific card** at the pill: mic blocked (with how to fix it), no mic, speech
  service offline, unsupported browser, storage failed, and analysis failed (used in step 4). Each offers
  Try again and/or Paste a transcript. An empty recording shows "Didn't catch anything" instead of saving
  a blank conversation.
- **Paste fallback** uses a native `<dialog>`, so focus trapping and Esc come free. In unsupported browsers,
  clicking the pill opens it directly with a note that live transcription works in Chrome. It asks for an
  optional duration, otherwise it estimates one at 140 wpm, so pace still works for pasted text.
- **For now a recording saves as one "Transcript" section with no flags.** Step 4 puts AI analysis into
  that same `processTranscript` function.

## Step 4: /api/analyze and the recap view with flags

**Prompt:** "can you keep going and open up in browser when done, i dont want to have to approve the process everytime".
From here I ran steps 4–11 back to back, committing after each one.

**Decisions**
- **Model: Claude Opus 5.5** (`claude-opus-5-5`), called server-side through the official Anthropic SDK, with
  `effort: "medium"`. That's a balance between writing natural-sounding rewrites and keeping the wait short after you stop recording.
- **Structured outputs + zod.** `client.beta.messages.parse` with `betaZodOutputFormat` makes the model reply in the
  schema. A second, stricter zod schema then validates the final contract the browser receives.
- **Server-side refusal fallback** (`fallbacks: "default"`) is on, so a rare safety decline is retried on a
  fallback model instead of failing the analysis.
- **The system prompt is byte-stable and prompt-cached.** Priorities, crutch words and the preferred
  rewrite style go in the user turn. The transcript is wrapped in `<transcript>` tags and treated as data, not instructions.
- **"Your exact words" is enforced in code, not just asked for.** The model's sections are used only for their
  labels and boundaries. The server rebuilds each section's text from the *original* transcript. If the
  model added, dropped or changed a single word, the output is rejected. Tidied punctuation is quietly
  restored to what you said. (Tested offline: tidied punctuation is restored; an edited or dropped word is rejected.)
- **Positions are computed on the server, not by the model.** Models are bad at character offsets, so the model
  only returns the quote. The server finds it (case-, quote-mark- and spacing-tolerant), checks the stated
  section first and then the others, and computes `start`/`end` itself.
- **Bad flags are dropped instead of failing the whole analysis:** flags for an unselected priority, quotes not
  in the text, overlapping flags, or flags missing any of the three versions.
- **Retry once with feedback.** If the JSON doesn't parse or the words were changed, the retry tells the model
  exactly what was wrong. After two failures, the route returns `analysis_failed`.
- **Your words are never lost.** If analysis fails (no key, offline, busy, failed), the conversation is still
  saved as "Your words", the pill says "Saved · moments unavailable", and the recap has a Try again button.
- **Privacy:** the route never logs transcripts, only the failure kind. Without `ANTHROPIC_API_KEY` it answers
  `503 not_configured` instead of crashing.
- **Recap:** flagged phrases are real `<button>`s (keyboard reachable, labeled "Check-in: “you know”. Open
  moment."), underlined in blue. The "N moments" chip dims everything that isn't flagged. A neutral line shows
  words, words per minute and crutch-word count, without judging them.

**What didn't work / constraints**
- There was no API key on this machine during the build, so the live model call couldn't be exercised end to end. The
  validation layer was tested with simulated model outputs instead, and the route was tested for the
  not-configured and bad-request paths.

## Step 5: Moment drawer with versions and "Sounds like me"

**Decisions**
- **The drawer matches wireframe 04:** "Moment 1 of 3", what you said (quote card), why it's flagged, what the
  listener was missing, then three version cards (Setup first, Name the feeling, Analogy). "Sounds like me"
  turns black with a ✓ when picked, as in the wireframe, and the card gets a blue border. Clicking it again un-picks.
- **The conversation list tucks away while the drawer is open,** like the wireframe (sidebar + transcript + drawer),
  so the transcript stays readable instead of being squeezed. A tiny in-memory store (`ui-store.ts`) lets the
  page tell the layout, without URL params, which would force Suspense boundaries in Next 16.
- **Preference learning starts here:** picks are saved on the flag in localStorage. Versions are ordered by the
  style you pick most, and that one gets a "Your usual style" tag. The same counts are sent to
  `/api/analyze` as `recentPickedApproaches`.
- **Keyboard and focus:** opening moves focus to the drawer heading. Esc closes and returns focus to the exact
  phrase that opened it. Up/down buttons step between moments.
- **Motion:** the drawer slides in from 24px over 200ms, and content cross-fades between moments. Both turn off under
  `prefers-reduced-motion`.

## Step 6: Home and Insights from stored data

**Decisions**
- **All numbers are computed in the browser** (`src/lib/stats.ts`), never by the AI: crutch counts, words per
  minute, unique-word ratio, time-to-point, feeling words.
- **Crutch counts are recounted from stored transcripts with your *current* list**, so adding "honestly" in
  Settings updates every past conversation, Home and Insights immediately.
- **One headline number per priority**, so each priority has a clear "did it get better" measure:
  - Get to the point → stories that reached the point within 40s ("2 of 3")
  - Give the setup first → stories with no setup flag
  - Name the feeling → stories with a real feeling word and no vague-feeling flag
  - Fewer crutch words → crutch words per minute (lower is progress)
  - Wider vocabulary → share of different words
  - Pace → words per minute, **with no good/bad color**, because there's no right speed (core principle)
- **Insights shows only your priorities as progress cards** (blue label, change from last period). Other
  metrics sit in a muted "Everything else, for your information" row. The crutch chart says "Not one of
  your priorities" when that's true.
- **The change line** reads like a person: "↑ from 1 of 2 last week", "↓ 18% from last week". Improvements use the
  accent color, regressions stay in plain ink rather than red, so it never feels like a scold. The warning red is saved for errors.
- **Chart (applied the data-viz checklist):** single series, so one accent hue, no legend, accent validated by
  the palette script (PASS). Columns capped at 24px with 4px rounded tops, square at the baseline, 2px gaps,
  recessive axis showing only 0 and a clean max. Each bar is a button with a hover/focus tooltip and a full aria
  label, plus a screen-reader table. Bars grow in once (off under reduced motion).
- **Home** follows wireframe 02: today's counts for the two crutch words you use most this week, a weekly stat for
  your top priority, recent conversations with moment chips, this week's focus (top priority + progress) and a
  word of the day drawn from your own vague words (starter list before you have any).
- **Stat numbers count up** (600ms ease-out), and show the final value instantly under reduced motion. Screen readers get
  the final value, not the animation.
- **Moved one sample to 9 days ago** so the week toggle shows a real "from last week" comparison for reviewers.

**What didn't work**
- React's purity lint rule rejected `Date.now()` during render. Added a `useNow()` hook that ticks every
  minute, which also makes "today" roll over at midnight without a reload.

## Step 7: Pattern engine, /api/patterns and the Speaking profile page

**Decisions**
- **The pattern engine runs in the browser** (`src/lib/patterns.ts`) and is recomputed from stored data
  whenever anything changes, so it's always current after a save. The rules are simple and every card carries its evidence:
  - **Recurring habit:** a signal in ≥3 of the last 5 conversations → "You leave the feeling vague · In 3 of 3 recent conversations."
  - **Context:** a crutch word with ≥60% of its uses in one *kind* of section. Section labels are mapped to kinds
    (setting things up / telling what happened / describing feelings / making your point) because the AI's
    labels vary from story to story.
  - **Trends:** this week vs last week, called out at ≥15%.
  - **Timing:** time-to-point over 40s in most stories → "You save your point for the end." It replaces the
    "late-point" habit so the same story isn't told twice.
  - **Preference:** the rewrite style picked most is shown first and sent to `/api/analyze`.
- **Only priority patterns are highlighted.** The rest appear in dashed "For your information" cards.
  **Pace trends aren't mentioned at all unless Pace is a priority.** I caught this in testing: the first
  version reported a words-per-minute trend to someone who hadn't chosen Pace, which breaks the core principle.
- **`/api/patterns` sends numbers only:** per-conversation counts, rates, time-to-point, signal counts, crutch
  counts by section *kind*, plus the vague words themselves (needed to suggest new words). Tested: the summary built from the
  samples contains none of their text. The server validates the summary's shape and size.
- **AI results are cached** in localStorage under a hash of the numbers, so the AI is only called again when
  the numbers change. A failed call retries after 10 minutes. With no AI, everything falls back to the local
  engine, so the samples show patterns right away even without an API key.
- **Where the AI output shows up:** pattern cards (Insights + profile), this week's focus on Home (title + tip)
  and the 5 new words on Insights.
- **Speaking profile page:** your habits, the rewrite styles you prefer (bars + "Your favorite"), how each
  priority is trending (this week vs last + a 4-week mini chart), and a neutral "At a glance" section. Below 3
  conversations it shows "Record 3 conversations to see patterns" with a 3-step progress bar.
- `/api/patterns` uses `effort: "low"`, since it's a short summarization over numbers.

## Step 8: Visual polish pass

**Prompt (mid-step):** "can you refer to how these frames look here i want the design to look something like this"
with a link to the **Moodboard** page of the Figma file.

**What the moodboard showed:** soft iridescent light (periwinkle, lavender, blush, sky), frosted-glass cards on a cool
light-gray ground, glowing gradient orbs, pill-shaped controls, and an elegant serif for big greetings ("Good
evening, Olivia!"). **This replaced the brief's original warm off-white (#FAF9F7) look.** I kept everything the brief
treats as product rules: one accent (#295CEB) for flags and highlights, Inter for UI text, and 4.5:1 contrast.

**Decisions**
- **Tokens, not one-offs.** The reskin lives in `globals.css` (`--color-iris-1..4`, `.glass`, `.orb`, `--shadow-card`,
  `--font-display`), so every screen picked it up through `Card`, `PageHeader`, the sidebar and buttons.
- **Background:** four large, low-opacity radial gradients fixed behind everything, so the glass cards have something to
  frost. Muted text was darkened slightly (#66667A) to keep contrast on the cooler ground.
- **Glass:** cards, the sidebar, the conversation list, the drawer and the priority cards use white at 72% with a 20px
  backdrop blur and a very soft two-layer shadow. Radius went from 14px to 20px, closer to the moodboard's softness.
- **Instrument Serif for display headings only** (page titles, greeting, onboarding, empty states, wordmark). Body and
  UI stay in Inter for readability.
- **The orb** (layered radial gradients with a slow hue drift) is the brand mark next to "glinted", sits above the
  greeting and onboarding, replaces icon circles in empty states, and is the "Finding your moments…" indicator in the
  pill. It's decorative and hidden from screen readers. The drift stops under reduced motion.
- **Pill-shaped controls** (buttons, nav items, search) as in the moodboard. The selected "Sounds like me" stays black
  with a ✓, matching the wireframe.

**Polish found by clicking through the running app in Chrome**
- **The moment drawer quoted only the flagged phrase** ("you know"). It now shows the whole sentence with the phrase
  highlighted, as in wireframe 04.
- **Priority labels on Insights rendered gray** because two Tailwind color classes conflicted. `Label` got an
  `accent` prop. `Card` had the same problem with padding, so its default padding now steps aside when you pass your own.
- **Trend titles read awkwardly** ("Your time to the point went up 179%"). They're rewritten as plain sentences per
  metric ("You're taking longer to get to the point"), with the percentage moved to the evidence line.
- **The iridescent background didn't show** at first because the body's own background painted over it. It now sits on `html`.
- **Late-night greeting:** at 1am it said "Good morning". Before 5am it now says "Good evening".
- **New states:** a "Finding your moments…" skeleton row in Home and the conversation list while a recording is being analyzed,
  plus a Conversations empty state with Start recording, Try a sample and a paste option.

### Step 8b: Feedback round on the restyle

**Prompt:** "i dont like the font going on. i would also like the pill to be more noticeable, introduce more color and shapes, experiment"

- **Font:** dropped Instrument Serif. Display headings are now Inter at weight 650 with tight tracking (-0.03em),
  smaller (28–32px), so one family runs through the whole app.
- **A color and a shape for each priority** (`components/Shape.tsx`): Get to the point is a periwinkle play-arrow,
  Setup first sky stacked bars, Name the feeling a blush flower, Fewer crutch words a lavender squircle, Wider vocabulary
  a mint sparkle, Pace a peach wave. They appear on the priority cards (tile, tinted selected state), as large faded
  shapes behind Insights and Home stat cards, on the weekly-focus card, the moment rail, drawer tags, pattern tags and the
  profile trend bars. Shapes are decorative (`aria-hidden`), the priority name is always there as text, and the
  single accent blue is still the only color that means "flagged".
- **Pill:** it was a thin gray handle. It's now a real button: an orb, "Record" and a Space hint, wrapped in a slowly
  turning iridescent conic ring with a breathing glow. While listening, the ring spins faster, an orb swells with your
  voice level, and the waveform bars run periwinkle → blush → sky. Saved shows a gradient check. Reduced motion stops
  the spin and the breathing.

## Step 9: Responsive

- **Below 768px the sidebar becomes a glass bottom tab bar** (5 tabs, safe-area padding). The pill sits just above it.
- **Conversations on mobile:** the list is the whole page. Opening one replaces it, with a "← Conversations" back link.
- **The moment drawer becomes a bottom sheet** (88dvh max, grab handle, dimmed backdrop you can tap to close, slides up).
  The pill hides while the sheet is open so it doesn't cover "Sounds like me".
- **What didn't work:** the sheet first used the same frosted glass as on desktop, and the transcript showed through
  it in a distracting way. On mobile it's now solid white with no blur. To make that possible, `.glass` moved into Tailwind's
  `components` layer; as an unlayered class it was overriding every utility.
- **What didn't work, testing:** Chrome wouldn't shrink the window below its minimum width, so I tested
  mobile by putting three 390px iframes of the app side by side in the page.
- **Smaller:** the "Space" hint is hidden on touch screens. Page padding and heading sizes step down.

## Step 10: README (in place of deploying)

The user is creating the repo and deploying it themselves, so this step became a README: what the app does,
how analysis keeps your exact words, local setup, the one env var, and Vercel deploy steps (dashboard and CLI).
It also covers how the app behaves with no key, so a reviewer can try it before adding one.

## Step 11: High-fi screens in Figma

New page **"High-fi screens"** in the challenge file, built as editable layers, not screenshots (no image fills
on the page):
- **Tokens:** a local `glinted` variable collection (colors including the four iris tints, card/control radius,
  spacing), text styles (Display, Stat, Title, Heading, Body, Transcript, Small, Label, Caption), and effect styles
  (Glass card, Pill glow). Every surface and text color is bound to a variable.
- **Components:** icons (imported from the app's SVGs), Priority shape (6 variants), Orb, Nav item
  (Default/Active, with label and icon-swap properties), Sidebar, Chip, Stat card, Record pill (Idle / Listening /
  Processing / Saved).
- **Screens (1440×900):** Home; Recap with the moment drawer open; Insights; Onboarding; plus a Record pill states board
  with notes on motion.
- **What didn't work:** pill variants were clipped after `combineAsVariants` reset their sizing, and the orb turned into a
  rounded square when an instance was scaled up because its radius was a fixed 24. Both were fixed in the components.
- **Not drawn:** Speaking profile, Settings and the mobile layouts. They're in the running app.

## Step 12: Round 2 notes from Figma

**12a: Rail, dark mode, profile, Home, Insights, Ask glinted**
- Sidebar became a 76px icon rail with tooltips, a light/dark toggle and a profile menu.
- Light/dark/system theme, plus the palette experiments from the moodboard (Iris, Sorbet, Lime) in Settings → Appearance.
- Profile: an optional name (asked at onboarding) used in the greeting and avatar.
- Home: the orb sits beside "Good evening, {name}", with headline numbers. "Words you said most" shows each word as a bar and a count, with the change from last week.
- Insights: numbered 01/02/03 priority stats, a this-period vs last-period chart (crutch words, moments, speed), and a table with an inline bar per number.
- Ask glinted (`/api/chat`): streaming chat that knows how glinted works and can read your saved conversations to reflect on them. The conversations are prompt-cached.
- AI glyph (sphere/flower/cube with a dot network) marks AI-made content.

**12b: Deepgram + real progress**
- `/api/transcribe` (Deepgram nova-3, speaker labels, filler words kept). Only the speaker who talks most is analyzed.
- `/api/analyze` streams real progress (sections → moments → better versions), shown in the pill and the pending row.

**12c: Chrome extension** (`extension/`)
- A Wispr Flow–style pill on every site, plus the Alt+Shift+G toggle. It records in an offscreen document, then transcribes and analyzes.
- Finished recordings are handed to glinted the next time it's opened.
- Verified: every pill state (rendered with a stubbed `chrome` API) and the inbox handoff into glinted.
- Not verified: the installed extension and live Deepgram/Claude calls, because there are no keys here.

**Figma:** new "Design system" page with Light/Dark variable modes, a palette collection, a foundations board and the Components v2 board. "High-fi screens" gains Home v2, Ask glinted and Insights v2.

## Step 13: Revision 1

**1. Summary numbers removed.** Home no longer has the "conversations this week / minutes talked /
moments to look at" row. The greeting and "Paste a transcript" sit directly above the cards. Insights
keeps its stats.

**2. Ask Glinted is a floating chat.**
- The `/ask` page, its rail and tab-bar links, and the Home card are gone.
- A dark round button with a spark icon sits in the bottom-right corner of every screen
  (`aria-label="Ask Glinted"`). It opens a 360×480 popover above itself on desktop and a bottom sheet
  on phones.
- Close it with ✕, Esc or a click outside. Following a link to a conversation also closes it.
- Same chat, history and `/api/chat` as before.
- On phones the button sits above the recording pill's row. It hides while a moment's drawer is open.
- The Next dev badge is off, since it sat in the same corner.

**3. Delete and listen back.**
- **Delete:**
  - ⋯ menu on every conversation row (list and Home) and in the recap header.
  - A confirm dialog, then a 5-second Undo toast (bottom-left on desktop, top on phones).
  - If you were looking at it, you move to the next conversation, or the empty state.
  - The audio is deleted when the undo window closes. Audio left behind by a closed tab is cleaned up
    on the next visit.
- **Audio:**
  - While recording, `MediaRecorder` keeps one continuous copy, alongside speech recognition (and
    Deepgram's own segmented recorder).
  - It's stored in IndexedDB (`glinted-audio`), keyed by conversation id.
- **Timestamps:**
  - Web Speech: each final result's arrival time, eased back by an estimate of how long the phrase took.
  - Deepgram: its per-utterance start and end, offset across the 8-minute pieces.
  - Saved as `conversation.timeline`.
- **Player** under the title:
  - Play/pause, scrubber, elapsed and total time, and a 1× / 1.25× / 1.5× speed button.
  - It works out the length of MediaRecorder files, which often arrive without one.
  - Clicking a flag (in the transcript or the moments list) jumps a second before it and plays.
  - The part playing now gets a soft highlight.
  - Samples say "Audio isn't available for sample conversations". Extension, pasted and deleted
    conversations each get their own line instead.
- **Settings → Audio:** auto-delete after 7 / 30 days / never, and "Delete all audio". "Delete all data"
  clears audio too.
- **Privacy copy:** updated in the profile menu, onboarding and Settings.

**4. Why something was flagged.**
- Each highlight carries a small tag (Check-in, Repeat, Restart, Reset phrase, Vague feeling, Missing
  setup, Late point). Each tag has its own icon and tint, chosen away from the accent used for the
  underline.
- Hover or keyboard focus shows the one-sentence reason (`flag.why`, already one plain sentence from
  the prompt) as a tooltip tied by `aria-describedby`.
- Above the transcript: "Flagged based on what you care about: …" with a Change link to Settings →
  priorities. A "?" opens a legend of every tag.
- The drawer leads with "Why this was flagged": the tag, the priority, then the reason. Then "What you
  said", then "What your listener needed".
- The chat's app guide now covers the tags, playback, delete and the floating chat.

**Verified in the browser:**
- No stat row on Home.
- `/ask` is gone from the build and the nav.
- The chat opens, and closes with Esc and with a click outside. Checked on desktop and as a phone sheet.
- Tags, tooltip, legend and the drawer order.
- With a test conversation and a generated 68-second audio file: clicking "Restart" jumped to 0:20 and
  played, with the sentence highlighted; speed changed to 1.25×.
- Delete → Undo restored the conversation, its URL and its audio. Delete from a list row removed the
  audio after 5 seconds. The test data was removed afterwards.

**Not verified:** a real microphone recording end to end (timestamps from live speech recognition,
and the stored webm playing back).

## Step 14: Welcome page with a demo

**Asked:** a page for the demo and getting started. Two options came up: a landing page that leads
straight into onboarding, or real accounts (a login service and a database, which would change the
"saved only on this device" promise). The user chose the landing page, with no accounts.

**Built:** `/welcome`, shown without the app's sidebar, pill or chat.
- **Hero:** the tagline as the headline, a short explainer, and two buttons: "Get started" and
  "Try the demo". Underneath: "No account. Everything stays on this device."
- **How it works:** three steps (talk, see where you lost them, find a better way to say it).
- **Demo:** the real `Transcript` component on the "A day that didn't go as planned" sample, with tags
  and tooltips. Beside it is a panel with the drawer's content (why it was flagged, what you said, what
  your listener needed, three rewrites). "Sounds like me" works but only in memory. Nothing is written
  to storage. On wide screens the panel stays in view as you scroll; on phones, tapping a highlight
  scrolls down to it.
- **What it listens for:** every signal tag with its one-line meaning.
- **Privacy:** the same privacy copy as the rest of the app, plus another "Get started".

**Routing:** first-time visitors (not onboarded) are now sent to `/welcome` instead of
`/onboarding`. If you've already onboarded, the buttons say "Open glinted" and go Home. The glinted
logo on onboarding links back to the welcome page.

**Verified in the browser:** with onboarding switched off for a moment (and restored afterwards),
`/` redirected to `/welcome` and every "Get started" pointed to `/onboarding`. Clicking a highlight
updated the panel ("Moment 2 of 5", Restart). At 390px the tapped moment scrolled into view.

**Not done:** the welcome page isn't in Figma yet.

## Step 15: Revision 3

Revision 3 came from the moodboard comments. (Revision 2 never reached me; only 1 and 3 did.)

**1. Profile on top, one orb.**
- The top of the sidebar is now your profile: an avatar with your initials, your name, and your
  top priority as the second line. It opens a menu with Profile and Settings.
- **No "Sign out".** glinted has no accounts (that was decided with the welcome page), so a sign-out
  would do nothing. The menu says so instead. If accounts are added later, it goes here.
- **Avatar:** now a soft accent tint, not the iridescent orb.
- **The orb means the AI:** it stays on the record pill, the Ask Glinted button (which now shows it,
  in place of the spark icon) and the analysis screen. It's gone from beside "Good evening" and from
  the empty states (now a mic tile).
- **Kept the small brand mark** on the welcome and onboarding pages. Those pages have no sidebar, so
  without it the name would be missing.

**2. Home word cards.**
- "Words you said most" and its bars are replaced by up to 4 cards, one per crutch word you say
  most over the last 7 days. Each card shows the word, today's count, the change from the 7 days
  before (green ↓, soft red ↑, from the new `--color-good` and `--color-bad` tokens, tuned for dark
  too), a 7-day sparkline with today dotted, and a soft tile from the palette's iris colors.
- "See all words" links to Insights' new word chart.
- The priority ring card moved to the right-hand column.
- With nothing recorded in the last week, the cards fall back to everything recorded and skip the
  trend.

**3. Analysis screen.**
- While a recording (or a pasted transcript) is analyzed, the main area shows a card in place of
  the page. The page stays mounted underneath.
- **Visual:** a canvas of pastel dots that gather into a moving wave, one fifth of them per finished
  step, joined by fine lines once they land. Under reduced motion it draws still frames, updated only
  when a step finishes.
- **Five steps**, each waiting, working or done ✓, with a live detail line under the working one.
- **Every step is tied to real events:**
  - Transcribing: Deepgram running. The browser recognizer transcribes live, so this step is already
    done when it's used.
  - Stories: `/api/analyze` now also streams `stories`, counted from section labels as Claude writes
    them.
  - Moments: counted from quotes as they stream.
  - Better versions: the versions and wrap-up stages.
  - Updating your patterns: the new client stage `patterns`, while the conversation and audio are
    saved and patterns recompute from the new data.
- **When it's done:** every step shows done for 0.9s, then the recap opens on its own.
- No percentages anywhere.

**4. AI icons.**
- The AI glyph (a soft shape with a dot-and-line network) now uses fixed pastel blue, lilac and warm
  yellow, the same in every palette.
- Used on the Ask Glinted button and panel, the analysis steps, pattern cards and "Ways to say it"
  (in the recap drawer and the welcome demo).
- Nav, delete and play icons stay plain line icons.

**5. Priority picker.**
- No numbers or checkboxes. A picked card takes the accent tint, accent border and darker text,
  over 150ms.
- "N of 3 selected" sits above the cards, in onboarding and Settings.
- Clicking a 4th shows "You've already picked 3. Tap one to unselect it first." above that card for
  3 seconds, and nudges it once with the Web Animations API. Remounting the card to replay the shake
  would drop keyboard focus. The nudge is skipped under reduced motion.
- Settings still keeps at least one priority and explains why the same way.
- Onboarding's button is "Continue", enabled from one pick.

**6–7. Sidebar.**
- Icon and label, compact (36px rows).
- Below 1024px it's an icon-only rail with labels on hover. On wider screens a Collapse button
  switches to the rail, remembered on this device.
- A Light/Dark switch sits at the bottom. The theme follows the device until you pick one, then
  remembers it. The rail shows a single sun/moon button.

**8. Ask Glinted.**
- Before you type: the AI orb, a greeting, and three chips: "Analyze this week", "What do I say
  most?" and "How can I get to the point faster?"

**9. Insights.**
- **Each priority stat** reads e.g. "stories gave the setup first in the last week", with the %
  change vs the previous period.
- **The line chart is replaced** by a day-by-day bar chart. Today is in the accent and the other days
  are a soft tint. The hover tooltip gives the exact count and the change vs the same day before
  ("9 more than last Fri"). `CompareChart` was removed.
- **New "This week vs last week" chart** (`#words`) for your top crutch word: paired bars per day, a
  legend, a hover tooltip and a screen-reader table.
- **A one-line summary under each chart**, e.g. "You said “like” 83% more than last week (11 times
  vs 6)."

**Verified in the browser:**
- Home and Insights in light and dark, and Settings and onboarding in dark.
- Picking a 4th priority shows the note and nudge, and the note goes after 3s.
- The analysis screen, driven by a slowed-down copy of the progress stream in that tab only: the
  dots gathered, the steps and details updated ("Found 2 stories · 1 moment so far"), and the recap
  opened afterwards. The test conversation was deleted afterwards.
- The chat's empty state and chips. Your chat history was set aside and restored.
- The collapsed rail and its profile menu.
- Your theme and sidebar settings were put back as they were.

**Not verified:**
- A real microphone recording through the analysis screen.
- Live Claude and Deepgram calls (no keys here).
- How the canvas looks under reduced motion. The code path is there but wasn't emulated.
- Figma wasn't updated for revision 3.

**Later (not built):** the recording pill over other websites, like Wispr Flow. The Chrome extension
in `extension/` already puts a small pill on every site (see its README). A version that floats over
any app, not just Chrome, would need a desktop app (for example Electron or Tauri with a global
shortcut and an always-on-top window).

## Step 16: Revision 3 rolled back

The user asked to go back to before revision 3. The three revision 3 commits (6ca1e36, e94febc,
05afa81) are undone with one revert commit. The app is back to the welcome-page version (05cbbd8):
the icon rail sidebar, Home's word list, the pill-only progress, the numbered priority picker and
the earlier Insights. Step 15 above stays as a record of what was tried. To bring any of it back,
cherry-pick or revert this commit.

## Step 17: Theme-colored pill and chat, simpler profile, Sorbet removed

- **Record pill and Ask Glinted:** they now use a deep shade of the palette's color, not black.
  `--color-pill` is set per palette and per light/dark (Iris blue, Lime green), so the white text
  stays readable. The chat's send button and your message bubbles match. The Chrome extension's pill
  is unchanged.
- **Insights:** removed the "01 / 02 / 03" above each priority stat.
- **Speaking profile:** from four sections and about ten boxes down to two columns and three cards.
  - Left: "Your habits" (one list, priority patterns first, the rest as information below) and
    "Your priorities" (one card, one row per priority with its 4-week bars).
  - Right: "About how you talk", with four facts, the rewrite style you pick, your crutch words and
    the feelings you've named.
- **Sorbet palette removed:** anyone who had it selected falls back to Iris, both in the settings
  store and the script that sets the theme before the page paints. The palette picker now has two
  columns.
- **Welcome page:** reachable from inside the app ("See the demo and how glinted works" in the
  profile menu, and "See how it works first" on an empty Home), as well as on first visit.
- **Chatbot:** the code is unchanged; it only needs `ANTHROPIC_API_KEY`. There's now a git-ignored
  `.env.local` (copied from `.env.example`) with the slot blank. The user pastes the key themselves.

## Step 18: Insights shows data in different ways (from the moodboard)

"1 of 1", "0 of 1" and a bare "80" read like scores. Each priority now gets the picture that fits
its kind of data, borrowing from the moodboard's dashboard shots:
- **Yes/no priorities** (Get to the point, Setup first, Name the feeling): said in words ("Every
  time", "Half the time", "Not yet") with one dot per story, filled when you did it. Hovering a dot
  shows the story's title.
- **Pace:** a word ("Easy to follow") and a marker on a slow-to-fast gauge. There's still no target
  band, because there's no right speed.
- **Fewer crutch words:** the per-minute number with a mini dot-matrix of the last days.
- **Wider vocabulary:** the big number over a soft area wash of the trend.
- **Trend pill** in each card's corner ("↑ 12%", "↓ 8 pts"), green or soft red (`--color-good`,
  `--color-bad`).
- **Day by day:** the line chart is replaced by dot-matrix columns. Filled dots are this period,
  rings are the period before, today is highlighted, and hovering shows both numbers. A big total
  and "+N today" sit above.
- **"Everything else":** small icon tiles in words, not fractions.
- `inWords()` and `meets()` were added to `stats.ts`. The Home priority ring is unchanged.
- Checked all six priority types in the browser by temporarily switching priorities, then restored
  the user's.

## Step 19: Claude through Vercel AI Gateway

The user has no Anthropic API credits (Claude Pro doesn't include them), so Claude calls can now go
through Vercel AI Gateway.
- `getClaude()` in `src/lib/server/anthropic.ts` replaces `getClient()`.
  - With `ANTHROPIC_API_KEY` set, it calls the Anthropic API directly (`claude-opus-5-5`), as before.
  - Otherwise it uses AI Gateway (`anthropic/claude-opus-5.5`, base URL
    `https://ai-gateway.vercel.sh`), authenticated by `AI_GATEWAY_API_KEY` or, on Vercel, by the
    project's OIDC token from `@vercel/oidc`. The token is fetched per request because Vercel rotates
    it. Locally, the token comes from `.env.local` (written by `vercel link` or `vercel env pull`,
    valid for 12h).
- **Errors:** a gateway 402 (no credit or budget used up) is reported to the app as "not set up". The
  chat's not-set-up message no longer tells site visitors to edit `.env.local`.
- **Tested** with a direct gateway call: authentication worked and returned
  `403 customer_verification_required`. Vercel needs a card on file before free gateway credit can
  be used, and the user is adding it.

## Step 20: A living orb; gateway errors handled

- **Orb:** the orb is now animated, and every orb (Home, record pill, Ask Glinted, sidebar,
  welcome) gets it:
  - a blurred conic swirl of the palette slowly turning inside it (`::before`, 8s)
  - a glassy highlight that drifts (`::after`)
  - a soft breathing glow (`orb-pulse`, 3.6s)
  - The avatar's initials stay on top.
  - With reduced motion, the existing global rule stops it.
- **Gateway:** a 403 (free credit needs a card on file) is treated like being out of credit, so
  visitors see "isn't available right now", not a generic failure. A server log line now says why
  Claude isn't configured (never the token).
- **Live check:** the deployed function gets its OIDC token and reaches the gateway, which answers
  `customer_verification_required` until a card is added in Vercel.

## Step 21: Insights design rolled back

At the user's request, the Insights page goes back to its design before Step 18: the priority
numbers and the this-week-vs-last-week line chart. `insights/page.tsx` and `stats.ts` are restored
from before 5ec7784, and `insights/viz.tsx` is removed. The `--color-good` and `--color-bad` tokens
stay (unused), and everything after Step 18 (AI Gateway, the animated orb) is kept.

## Step 22: "Glinted", word bubbles, fewer shapes, list menu fix

- **Name:** "Glinted" with a capital G everywhere it's shown (`APP_NAME`, page text, chat prompt,
  extension name and labels). Storage keys (`glinted.*`, `glinted-*`) are unchanged so nobody loses
  data.
- **Home, "Words you said most":** the numbered rows with "11×" and "↑ 83%" are replaced by word
  bubbles.
  - Size shows how often you said a word; crutch words are blush, others sky.
  - One plain sentence about the top word follows ("came up most this week, more than last week").
  - Exact counts are in the hover title and screen-reader text.
- **Shapes removed:** the big faded shapes inside the priority card and "This week's focus" on Home,
  and in the three priority columns on Insights. The small label icons stay.
- **Conversation list:** each row's `…` menu sits in the top-right and opens to the left, inside the
  list (`openTo="left"`), so Delete no longer spills over the next section. Also fixed:
  `ConversationMenu` always added `relative`, which beat the list's `absolute` and put the button in
  the flow.

## Step 23: Lime only, theme-colored priority card, louder word of the day

- **Lime is the only palette.**
  - `PALETTES = ["lime"]`, and it's the default.
  - The boot script always sets `data-palette="lime"`, and stored Iris or Sorbet choices fall back
    to Lime.
  - The Iris CSS stays as the base tokens that Lime overrides.
- **Settings:** the Appearance section is removed. Light/Dark is still the sun/moon button at the
  bottom of the sidebar.
- **Home priority card:** the ring now runs from `--color-iris-1` to `--color-accent`, and the label
  icon is an accent dot instead of the priority's own shape and color. "This week's focus" is tinted
  with the palette, not the priority color.
- **Word of the day:** now a lime gradient card with a large display-font word and a pill reading
  "Try it instead of …".
- **Sample conversations (Settings):** the description now says what they are (three made-up,
  already-analyzed conversations to explore before recording), that they're marked "Sample", that
  they count in stats while present, and that removing them doesn't touch your own recordings.

## Step 24: Bigger Ask Glinted, livelier orb, aligned profile, no sidebar orb

- **Sidebar:** the orb (home link) at the top is removed; the nav starts at the top.
- **Ask Glinted:** now a 56px pill with its own orb, a sparkle and the words "Ask Glinted", with a
  breathing glow (`.ask-glow`). When the chat is open it becomes a round close button. The panel
  still opens above it.
- **Orb motion, more visible:**
  - the swirl runs about twice as fast (4.5s), scales more (1.25) and is more saturated, with the
    theme accent mixed in
  - a bright blob wanders inside (`orb-wander`)
  - the pulse is deeper and faster (2.8s)
  - Reduced motion still stops all of it.
- **Speaking profile:** the descriptions under "Your habits" and "About how you talk" each reserve
  two lines on wide screens, so both cards start on the same line (checked: both tops at 216px).
  The right column no longer sticks while scrolling.

## Step 25: Ask Glinted button restored; calmer orb

- **Ask Glinted:** the button is back to the round 48px icon button from before Step 24, and
  `.ask-glow` is removed.
- **Orb:** toned down between the first and second versions:
  - swirl 9s, scale 1.08, blur 5px, 80% opacity
  - the wandering highlight is fainter and slower (8s)
  - the pulse is softer (4s, smaller ring)
  - the drift is back to 9s

## Step 26: Voice icon, your vocabulary list, combined focus card (local, awaiting approval)

- **Speaking profile icon:** a voice waveform (`VoiceIcon`) instead of the person outline.
- **Vocabulary list:** `src/data/vocabulary.ts` holds `VOCABULARY_TEXT`, one word per line as
  `word | vague word it replaces | meaning`.
  - It's seeded with about 30 precise words (apprehensive, disconcerting, pivotal…).
  - The list is added to both AI system prompts (analysis and patterns). The prompts now ask for
    more precise, more advanced words that still sound natural out loud, preferring the list.
  - On the device, `wordsToTry` puts list words that replace a vague word you actually used first,
    then the AI's suggestions. Word of the day draws from the list.
- **Home layout:**
  - "Give the setup first" (ring) and "This week's focus" are one card: the focus title and tip
    above, and this week's progress (smaller ring and text) below a divider.
  - Row 2 now stretches, so Word of the day matches Recent conversations' height (checked at
    1440px: both 403–703).
- Shown to the user before deploying.

## Step 27: Signal tags above the words; Insights link removed

- **Recap transcript:** each moment's signal tag (Check-in, Vague feeling…) now floats just above
  the start of its underlined words, instead of sitting inline before them.
  - Line height is up from 1.9 to 2.45 to make room, with more space under each section title.
  - The hover tooltip moved up so it clears the tag.
  - The welcome demo uses the same transcript, so it changed too.
- **Insights:** removed the "See your speaking profile →" link under "Pattern this week".

## Step 28: Tags back inline; priority columns removed from Insights

- **Recap transcript:** undid Step 27's tags-above-words. `Transcript.tsx` is restored from before
  c915b99: tags sit inline before the words again, with the earlier line height.
- **Insights:** removed the row of priority columns at the top. The page now goes from the period
  line straight to the chart, words to try and pattern. Priority progress still shows on Home
  ("This week's focus") and the Speaking profile.

## Step 29: Insights subtitle removed

Removed "Only your priorities are tracked as progress. Everything else is just information." from
the Insights header.

## Step 30: Revision 4 (branch `revision-4`, local only, not deployed)

Built on the `revision-4` branch and committed locally. Not pushed, not merged to `main`, not
deployed. Review it on `npm run dev` with `NEXT_PUBLIC_SHOW_CHANGES=true` in `.env.local`.

### Glint score

This is worked out on the device in `src/lib/score.ts`. It gives the same result every time and
uses only the priorities you picked. Each priority gets a 0–100 sub-score for each conversation.
`clamp` rounds the result and keeps it between 0 and 100. `per100(n) = n / wordCount × 100`.

Restarts, reset phrases and long blank pauses (gaps over 3s in the timing, where the line before
doesn't end a sentence) lower the Flow priorities:
`flowPenalty = min(25, 6 × (restarts + resetPhrases + blankPauses))`.

| Priority | Part | Formula |
|---|---|---|
| Fewer crutch words | Flow | `100 − 9 × per100(crutchWords + checkIns) − flowPenalty` |
| Get to the point | Flow | `100 − 2 × max(0, timeToPointSec − 8) − 15 × latePointFlags − flowPenalty` |
| Pace (only if chosen) | Flow | `100 − 1.5 × (wpm outside 130–170) − flowPenalty` |
| Name the feeling | Picture | `100 × (named + 0.5) / (named + vague + 1)` |
| Wider vocabulary | Picture | `(uniqueRatio − 0.55) / 0.25 × 100 − 12 × vagueWords + min(30, 10 × vocabularyListWordsUsed)` |
| Give the setup first | Picture | `100 − 30 × missingSetupFlags` |

How the inputs are counted:

- **named:** distinct feeling words from `FEELING_WORDS`.
- **vague:** placeholders such as "crazy", "a lot", "a whole thing", "whatever" and "weird", plus
  vague-feeling flags. A phrase counts once.
- **vocabulary list words used:** words from `src/data/vocabulary.ts` that appear in the
  conversation.

How the sub-scores combine:

- **Parts:** Picture is the average of your Picture priorities and Flow is the average of your Flow
  priorities. A part appears only if you chose at least one priority in it.
- **Score:** the rounded average of your chosen priorities' sub-scores.
- **Average:** the mean score of up to the 10 conversations before this one. Insights uses your
  latest 10.
- **Personal best:** higher than every earlier score, once there are at least 3 earlier scores.
- **What pulled it down:** for each part below its average, the sub-scores that dropped and their
  evidence ("“you know” 6 times", "2 restarts").
- **Tip:** one tip, aimed at the priority that dropped the most.
- **Scope:** conversations whose analysis failed are left out. Changing your priorities
  recalculates every past score.

### Focus suggestions

The rule lives in `src/lib/focus.ts`.

- **When it suggests:** a part counts as strong in a conversation when it is ≥ 80, or ≥ 10 points
  above that conversation's average. If one part is strong in 4 of your last 5 conversations, it
  suggests a priority you haven't chosen.
- **What it suggests:** priorities in the other part come first. Ties go to priorities your
  onboarding answers pointed to.
- **Try it:** adds the priority. If you already have 3, it asks which one to replace. It also logs
  the change to `focusHistory`, and pauses suggestions for 7 days.
- **Not now:** hides suggestions for 7 days.

### Revision 4 changes (each wrapped in `<ChangeHighlight>`)

| Page | What changed |
|---|---|
| Onboarding | **New:** progress dots (3 questions plus the result screen) |
| Onboarding | **New:** question 1, "what impresses you most?" (pick any) |
| Onboarding | **New:** question 2, "what would make you think that went well?" (pick any) |
| Onboarding | **New:** question 3, how progress should feel (pick one) |
| Onboarding | **New:** "Here's what Glinted will listen for": the top 1–3 picks pre-selected, a "Because you said…" line under each, the 3-pick limit message, then Continue |
| Recap | **New:** Glint score card: the score, your average, a Personal best badge, the Picture/Flow breakdown, "What pulled it down" and a tip, and the "How your score works" popover. It follows your progress choice ("Better than your average" with no numbers, or hidden behind "Show score") |
| Home | **New:** focus suggestion card with the orb, Try it and Not now |
| Insights | **New:** focus suggestion card |
| Insights | **New:** Glint score trend for your last 10 or 30 conversations, with a dashed average line, stars on personal bests, a hover tooltip and the "How your score works" popover |
| Speaking profile | **New:** "Your focus over time" timeline ("Dec 13: moved on to Give the setup first") |
| Settings | **Changed:** priority cards change color when picked, and explain the 3-pick limit (the color-change selection from revision 3) |
| Settings | **New:** "Change my answers", which reruns the three questions starting from your saved answers |
| Settings | **New:** "How your progress feels" (Personal bests / Just up or down / Hidden) |
| Settings | **Changed:** samples description (12 samples, removed automatically after 3 real conversations) |

### Samples

- There are now 12 samples over the last three weeks: stories to friends, a study-app pitch
  practiced three times, and explaining a dining-app research project in lab meetings and to an
  advisor.
- Scores rise over time, with one dip near the end ("Research update for my advisor"). So the demo
  shows a score, personal bests, a below-average recap with reasons, and a focus card.
- The samples carry `sampleVersion`, so an older set on a device is replaced by the current one.
- `syncSamples()` removes the samples once 3 real conversations exist.

### Before deploying

When you say "deploy":

1. Remove every `<ChangeHighlight>` wrapper and delete `src/components/ChangeHighlight.tsx`.
2. Remove `NEXT_PUBLIC_SHOW_CHANGES` from `.env.local` and `.env.example`.
3. Confirm a search for `ChangeHighlight` returns nothing.
4. Run the production build and check each changed page with `npm start`.
5. Merge to `main`, push and confirm the Vercel deployment.

## Step 31: Revision 4 deployed

Deployed December 13, 2026 at 5:36 PM EST to https://glinted.vercel.app.

- Removed every review highlight. The content stays. Deleted the highlight component and the
  `NEXT_PUBLIC_SHOW_CHANGES` flag (from `.env.local` and `.env.example`). A search of the code
  for the component's name now finds nothing; it only appears in the history above.
- `npm run build` passes with no errors or warnings.
- Checked Home, the recap, Insights, onboarding, the Speaking profile and Settings in
  `npm start`. No highlights were left and the console had no errors.
- Merged `revision-4` into `main` and pushed.
- A push doesn't deploy because GitHub isn't connected to the Vercel project, so I deployed with
  `vercel --prod`. The deployment is Ready and aliased to glinted.vercel.app.

## Step 32: Dark-mode contrast, varied words to try, chat outline, habit icons

- **Home, dark mode:**
  - The "Words you said most" bubbles are near-solid in dark mode, with dark text.
  - Word of the day: the "Try it instead of…" pill used `bg-white`, which turns near-black in
    dark mode. It's now real white with darker text in both themes.
- **Insights, new words to try:**
  - The words were mostly ways to say "a lot". Now each word replaces a different phrase, and
    variants count as one phrase ("it was a lot" counts as "a lot").
  - Gaps are filled from the vocabulary list. The AI prompt now asks for 5 different phrases too.
- **Ask Glinted button:** a soft outline ring around the circle.
- **Speaking profile:** every habit row has an icon. The secondary, "for your information" rows
  had none.

Deployed December 13, 2026 at 5:54 PM EST to https://glinted.vercel.app.

## Step 33: Any language, voice enrollment, learn from a speaker you admire, pauses out of the score

These changes come from comparing the live site with the PRD.

- **Pauses out of the score (PRD: never flag pace, pauses or volume):**
  - Long blank pauses no longer lower Flow. Only restarts and reset phrases do.
  - Pace counts only if you pick it, and focus suggestions never propose it.
  - The "How your score works" popover now says so.
- **Speak in any language:**
  - `/api/transcribe` uses Deepgram nova-3 with `language=multi` (55 languages, switching
    mid-sentence). If Deepgram refuses that combination it falls back to `detect_language=true`,
    then English.
  - The detected language is saved on the conversation and sent to `/api/analyze`. The prompt
    writes every line the speaker reads in their language, keeps quotes verbatim, and treats that
    language's fillers ("o sea", "du coup", "äh", "tipo", "えーと"…) as crutch words.
  - Word counting and phrase matching work in any script. `CRUTCH_BY_LANG` adds common fillers
    for 10 languages on top of your own list.
  - The AI also returns `feelingWords`, the feelings you named in your own words, so "Name the
    feeling" works beyond the English word list.
  - The recap subtitle names the language when it isn't English. The chat replies in the language
    you write in, and pattern cards use your conversations' language.
  - The browser fallback records in the browser's language.
  - The app's own buttons and labels stay in English.
- **Voice enrollment (Settings → Your voice):**
  - You read one sentence (5–12 s). The sample stays in IndexedDB as `__voice_sample__`.
    Auto-delete and "Delete all audio" leave it alone; "Remove my voice sample" deletes it.
  - With a sample saved, recordings are sent to Deepgram in 110 s pieces. Each piece is
    re-encoded in the browser as a 16 kHz mono WAV: sample, 1.5 s of silence, then the piece. That
    stays under the 4.5 MB request limit.
  - The `X-Glinted-Voice-Sample-Sec` header tells the server where the real recording starts. The
    speaker in the sample is "you"; that stretch is cut and the timings are shifted back. Without a
    sample, or if no speaker matches, it's still whoever talked most.
  - Checked in Chrome with generated tones: the sample, the silent gap and the recording all land
    in the right place.
- **Learn from a speaker you admire (Speaking profile):**
  - Paste their transcript and a name. `/api/admire` returns a one-line summary and 3–5
    pointers, each with the move, a quote from them, and how it could sound "in your words". Your
    own recent lines are sent too, so it sounds like you.
  - Results are saved on the device (`glinted.admired.v1`, up to 10).
- **Chrome extension:**
  - It now passes the detected language through to analysis and defaults to
    https://glinted.vercel.app.
  - Settings has a "Record on other sites" section with a download (`/glinted-extension.zip`,
    rebuilt with `npm run zip-extension`) and install steps.

**Not verified end to end:** `language=multi` together with speaker labels, voice matching on a
real two-person recording, and `/api/admire`. All three need `DEEPGRAM_API_KEY` and a working AI
key in the environment.

## Step 34: Fewer, less repetitive samples

- Removed two samples that repeated a scenario: "Two-minute pitch practice" (a third take on the
  same study-app pitch) and "Lab meeting: survey results" (a second lab meeting on the same
  project). There are now 10 samples.
- Moved "Pitching the study-group app" a few days earlier, so the last five samples still trigger
  the focus suggestion.
- Re-scored with several priority mixes. Each one still shows personal bests, the below-average
  "Research update for my advisor" recap with reasons and a tip, and a focus card.
- `SAMPLE_VERSION` is 3, so devices with the older 12 swap them automatically.

Deployed December 13, 2026 at 6:34 PM EST to https://glinted.vercel.app.

## Step 35: Try the demo, welcome navigation, Insights alignment

- **Try the demo** (welcome page) now skips setup and opens Home with the 10 samples loaded
  (`startDemo()` in `src/lib/samples.ts`). A new visitor gets starter priorities (Get to the point,
  Name the feeling, Fewer crutch words); a returning user keeps theirs.
- The welcome page header shows only the logo; the hero buttons are the only CTAs.
- Profile menu and Home's empty state: "See how Glinted works" → `/welcome`.
- Insights: the "This week vs last week" card stretches to the height of the new-words and pattern
  column; `CompareChart` takes a `fill` prop and grows its plot to fit.
- **PRD:** the prompt for these changes is saved under "Prompt references".
- **Figma (High-fi screens):** Insights comparison card stretched with a taller chart; new words
  now replace different phrases; Home first-run link renamed; the Rev 5 welcome note says 10
  samples, lists the starter priorities and was moved off the record-pill board.

Deployed December 13, 2026 at 11:27 PM EST to https://glinted.vercel.app.

## Step 36: A separate demo space, 8 samples with more moments, no paste on Home

- **Two spaces on one device.** "Try the demo" switches to a demo space (`glinted.space = "demo"`,
  keys under `glinted.demo.*`) with the samples and its own settings (starter priorities). Your
  own account keeps its keys as before. A banner on every demo page says so, with **Start my own**.
- **Your own account is clean:** samples only ever live in the demo, and any samples left in your
  account from before are removed. "Get started" / "Open Glinted" on the welcome page always opens
  your own account: the survey if you haven't done it, otherwise Home. Leaving the demo is a full
  page load, so the "not set up yet → welcome page" redirect can't fire mid-switch.
- In the demo, extension recordings aren't imported (they wait for your own account), audio
  auto-delete is skipped, and "Delete everything" leaves your own audio alone.
- Every "Try a sample" / "Add samples" button now opens the demo. Settings has a **Demo** section
  (Open the demo / Leave the demo).
- **Samples:** 8 now (removed "Catching up with Sam" and "A weekend in Chicago"). Six have 4–7
  moments each, 13 new in all. The two clean ones ("Final pitch run-through", "Telling Mom about
  the internship") are 3rd and 6th in the list. `SAMPLE_VERSION` is 4. The demo's latest recap is
  still below average with reasons; the focus card no longer triggers in the demo.
- **Home:** removed "Paste a transcript" (header button and the empty-state link). Pasting is
  still in the record pill's menu, and is what "Start recording" does in browsers without a mic.
- **Verified in Chrome** (your data backed up and restored): welcome → Try the demo → Home with 8
  samples and the banner; Start my own → survey → empty Home, demo still intact; your own account
  dropped its old samples and kept your recording.

## Step 37: Calls to action in the top right, Open Glinted always runs the survey

- Welcome page: **Try the demo** and **Get started / Open Glinted** moved from the hero to the top
  right of the header. The hero keeps the headline, intro and privacy line.
- **Open Glinted** (and the demo banner's **Start my own**) now always goes through the survey
  before your own Home. A returning user sees their saved answers pre-filled, and their priorities
  stay as they are unless they change an answer (or answered nothing, as with accounts set up
  before the survey existed).
- Switching out of the demo is an in-app navigation to the survey again (the survey page is
  exempt from the "not set up yet" redirect, so it can't bounce to the welcome page).
- Verified in Chrome with your data backed up and restored: Open Glinted → survey (3 priorities
  pre-picked) → Home, priorities unchanged; Try the demo → Start my own → survey.

Deployed December 13, 2026 at 11:44 PM EST to https://glinted.vercel.app.

## Step 38: Opening the site starts on the welcome page

- A fresh visit to `/` (a new tab or window) now redirects to `/welcome`, for everyone, set up or not.
  A per-tab `sessionStorage` flag (`glinted.entered`) is set once you're past it, so Home, reloads
  and in-app links work as usual afterwards. Links straight to another page (like `/insights`) open
  as before. Home isn't rendered while the redirect is pending, so it doesn't flash first.
- The flag is read inside the effect, not from the hydration snapshot, which briefly reports
  "entered" during hydration (that bug let a reload of `/` skip the welcome page).
- Verified in Chrome: fresh `/` → `/welcome`; Try the demo → Home, reload stays on Home;
  fresh tab at `/settings` → Home link stays on Home. No hydration errors.

**Figma (High-fi screens), Dec 14:** Welcome and Home already matched (top-right buttons, demo banner, 8 samples).
- **Settings:** "Sample conversations" became **Demo** (Open the demo). New **Your voice** (prompt sentence,
  Read it aloud, status) and **Record on other sites** (install steps, download link in the accent
  color) sections. The frame is 480px taller, and "Ask Glinted — suggestions" moved down to clear it.
- **Speaking profile:** new **Learn from a speaker you admire** section: form (name, transcript, privacy
  note, Find what to try) and one expanded saved speaker (made-up name) with a pointer, quote and a
  lime "In your words" box. Frame, nav rail and record pill moved to fit.
- **Home first run:** "Try a sample" → "Try the demo", copy updated.
- **Profile menu screen:** removed "Paste a transcript"; recent conversations match the 8-sample
  demo, with the moment chips lime and "No moments" neutral.
- **Welcome flow note:** rewritten for the current flow (opening the site starts at the welcome
  page, the demo space, Open Glinted → survey).
- Mistake on the way: a search for the Settings input box matched the whole Settings column, so
  the admire form briefly held two copies of Settings. They were replaced with the real input box.

Deployed December 14, 2026 at 12:48 AM EST to https://glinted.vercel.app.
