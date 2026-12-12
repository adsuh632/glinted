# glinted

See your own words after a conversation, find where you probably lost the listener, and get
better ways to say it in your own voice.

You choose 1–3 priorities (Get to the point, Give the setup first, Name the feeling, Fewer crutch
words, Wider vocabulary, Pace). Only those are flagged or tracked as progress. Everything else
stays neutral.

## How it works

- **Recording** happens in the browser with the Web Speech API (Chrome, Edge, Safari). If your browser
  can't record, paste a transcript instead.
- **Analysis**: `POST /api/analyze` sends the transcript to Claude on the server. Claude splits it into
  sections, flags moments that match your priorities, and suggests rewrites. The server then rebuilds
  each section's text from your original transcript, so what you see is always your exact words.
- **Patterns**: `POST /api/patterns` sends only numbers (counts, rates, trends), never transcript text,
  and gets back short pattern write-ups and new words to try.
- **Storage**: everything is kept in `localStorage` on your device. There are no accounts and no database.
  Transcripts are sent to the AI for analysis and aren't stored there.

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
| `ANTHROPIC_API_KEY` | For live analysis | Server-side key for the Claude API. Get one at https://console.anthropic.com. |

The key is read only on the server (`src/lib/server/anthropic.ts`) and never sent to the browser.
`.env.local` is git-ignored. Never commit a real key. `.env.example` lists the variable with no value.

## Deploy to Vercel

1. Push this folder to a new GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository. The defaults are right:
   framework Next.js, `npm run build`.
3. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` for Production (and Preview,
   if you want previews to analyze too).
4. Deploy. If you add or change the key later, redeploy so the functions pick it up.

Or from the command line, with the Vercel CLI (`npm i -g vercel`):

```bash
vercel link
vercel env add ANTHROPIC_API_KEY production
vercel --prod
```

The API routes set `maxDuration` (120s for analysis, 60s for patterns), which fits Vercel's
default function limits.

## Project map

```
src/app/                 screens (Home, onboarding, conversations, insights, profile, settings)
src/app/api/analyze      transcript → sections, flags, rewrites (Claude)
src/app/api/patterns     numbers-only summary → patterns + new words (Claude)
src/components/          shell, sidebar/tab bar, recording pill, recap, drawer, charts
src/lib/                 types, storage, metrics, pattern engine, validation, prompts
BUILD_LOG.md             decisions, dead ends and prompts, step by step
```

## Privacy

- Conversations, picks and settings stay in this browser's storage. **Settings → Delete all data**
  removes everything.
- Transcripts go to the Claude API for analysis only. The server doesn't log or store them.
- Crutch-word counts are worked out on your device, not by the AI.
