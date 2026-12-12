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
