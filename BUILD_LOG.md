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
