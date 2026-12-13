# glinted

See your own words after a conversation, find where you probably lost the listener, and get
better ways to say it in your own voice.

You choose 1–3 priorities (Get to the point, Give the setup first, Name the feeling, Fewer crutch
words, Wider vocabulary, Pace). Only those are flagged or tracked as progress. Everything else
stays neutral.

## How it works

- **Welcome page** (`/welcome`): what glinted does, a clickable demo on the sample story (nothing is
  saved), the signal tags, and the privacy note. First-time visitors land here; "Get started" goes to
  onboarding. There's no account or sign-up: everything stays on the device.

- **Recording**: with `DEEPGRAM_API_KEY` set, the app records audio and `POST /api/transcribe` sends it
  to Deepgram (nova-3), which labels speakers and keeps filler words. Only your voice (the speaker who
  talks most) is analyzed. Without it, the browser's Web Speech API is used (Chrome, Edge, Safari).
  If neither works, paste a transcript.
- **Chrome extension** (`extension/`): a Wispr Flow–style pill on every website, plus Alt+Shift+G.
  Recordings are analyzed right away and added to glinted the next time it's opened. See
  `extension/README.md`.
- **Analysis screen**: when a recording stops, the main area shows five steps with live status and dots
  that gather into a wave as each one finishes, then opens the recap. Progress comes from the real
  stream below (stories and moments are counted as Claude writes them), never a timer.
- **Analysis**: `POST /api/analyze` sends the transcript to Claude on the server and streams real
  progress (splitting it into parts, finding moments, writing better versions) to the pill. Claude splits it into
  sections, flags moments that match your priorities, and suggests rewrites. The server then rebuilds
  each section's text from your original transcript, so what you see is always your exact words.
- **Patterns**: `POST /api/patterns` sends only numbers (counts, rates, trends), never transcript text,
  and gets back short pattern write-ups and new words to try.
- **Ask Glinted**: the round chat button in the bottom-right corner of every screen opens a small chat
  (a bottom sheet on phones). `POST /api/chat` streams answers from Claude. Each question sends your saved
  conversations (full words for the newest, up to a budget) so it can quote and reflect on them, and
  it knows how glinted works. The conversations are prompt-cached so follow-up questions are cheap.
- **Listening back**: while you record, `MediaRecorder` also keeps a copy of the audio. It's saved in
  this browser's IndexedDB with the conversation, along with a rough timestamp for each part of the
  transcript. The recap has a player; clicking a flagged moment jumps there. Settings → Audio can
  delete all audio or auto-delete it after 7 or 30 days.
- **Storage**: conversations and settings are kept in `localStorage`, audio in IndexedDB, all on your
  device. There are no accounts and no database. Your conversations and their audio are saved only on
  this device. Transcripts are sent to AI for analysis and aren't stored there.

## Run it locally

Requirements: Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local     # then add your key (see below)
npm run dev                    # http://localhost:3000
```

The app works without a key. Sample conversations, the paste flow and all the screens still work,
and new recordings are saved as plain transcripts marked "moments unavailable" until analysis is
set up.

Other scripts: `npm run build`, `npm run lint`.

## Environment variables

| Name | Required | What it's for |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | For analysis and Ask Glinted | Server-side key for the Claude API. Get one at https://console.anthropic.com. |
| `DEEPGRAM_API_KEY` | For the extension; optional in the app | Server-side key for Deepgram speech-to-text. Get one at https://console.deepgram.com. Billed per minute of audio. |

Both keys are read only on the server (`src/lib/server/anthropic.ts`, `src/app/api/transcribe/route.ts`)
and never sent to the browser or the extension.
`.env.local` is git-ignored. Never commit a real key. `.env.example` lists the variable with no value.

## Deploy to Vercel

1. Push this folder to a new GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository. The defaults are right:
   framework Next.js, `npm run build`.
3. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` and `DEEPGRAM_API_KEY` for
   Production (and Preview, if you want previews to analyze too).
4. Deploy. If you add or change the key later, redeploy so the functions pick it up.

Or from the command line, with the Vercel CLI (`npm i -g vercel`):

```bash
vercel link
vercel env add ANTHROPIC_API_KEY production
vercel env add DEEPGRAM_API_KEY production
vercel --prod
```

The API routes set `maxDuration` (120s for analysis, chat and transcription, 60s for patterns), which
fits Vercel's default function limits. Recordings are uploaded in segments under Vercel's 4.5 MB
request limit. After deploying, open the deployed glinted once with the extension installed so it
switches to that address.

Note: the API routes are public, so anyone who finds the URL could use your keys. For a demo
that's usually fine; for real use, add sign-in or Vercel's deployment protection.

## Project map

```
src/app/                 screens (welcome, Home, onboarding, conversations, insights, profile, settings)
src/app/api/analyze      transcript → sections, flags, rewrites (Claude)
src/app/api/patterns     numbers-only summary → patterns + new words (Claude)
src/app/api/chat         Ask Glinted: questions + saved conversations → streamed answer (Claude)
src/app/api/transcribe   audio → your words, speaker-labeled (Deepgram)
extension/               Chrome extension: pill on every site, offscreen recorder
src/components/          shell, sidebar/tab bar, recording pill, recap, drawer, charts
src/lib/                 types, storage, metrics, pattern engine, validation, prompts
BUILD_LOG.md             decisions, dead ends and prompts, step by step
```

## Privacy

- Conversations, their audio, picks and settings stay in this browser's storage. Deleting a
  conversation removes its transcript and audio. **Settings → Delete all data** removes everything.
- Transcripts go to the Claude API to analyze a conversation or answer a question in Ask Glinted.
  Audio goes to Deepgram for transcription. The server doesn't log or store either.
- Crutch-word counts are worked out on your device, not by the AI.
