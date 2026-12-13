import { corsHeaders, json, preflight } from "@/lib/server/cors";

export const maxDuration = 120;

/** Vercel functions accept request bodies up to 4.5 MB; recordings are split below that. */
const MAX_BYTES = 4_400_000;

const DEEPGRAM_BASE =
  "https://api.deepgram.com/v1/listen?model=nova-3&diarize_model=latest&filler_words=true&smart_format=true&punctuate=true&utterances=true";
/**
 * Any language: nova-3's multilingual mode first (handles switching languages mid-sentence),
 * then language detection, then English, in case Deepgram refuses a combination.
 */
const LANGUAGE_MODES = ["&language=multi", "&detect_language=true", "&language=en"];

interface DgUtterance {
  speaker?: number;
  transcript: string;
  start: number;
  end: number;
  words?: unknown[];
}
interface DgResponse {
  metadata?: { duration?: number };
  results?: {
    channels?: { alternatives?: { transcript?: string; languages?: string[] }[]; detected_language?: string }[];
    utterances?: DgUtterance[];
  };
}

export function OPTIONS(request: Request) {
  return preflight(request);
}

/** GET /api/transcribe: is server-side transcription set up? Lets the app pick a recorder. */
export function GET(request: Request) {
  return json(request, { enabled: !!process.env.DEEPGRAM_API_KEY });
}

/**
 * POST /api/transcribe
 * Body: the recorded audio (webm/ogg/mp4 etc). Sends it to Deepgram with speaker labels and
 * filler words kept, then returns only the main speaker's words: the person wearing the mic
 * talks the most, and Glinted only ever analyzes your side of a conversation.
 * The audio isn't stored or logged here.
 */
export async function POST(request: Request) {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return json(request, { error: "not_configured" }, 503);

  const type = request.headers.get("content-type") ?? "";
  if (!/^(audio|video)\//.test(type)) return json(request, { error: "bad_request" }, 400);
  const audio = await request.arrayBuffer();
  if (audio.byteLength === 0) return json(request, { error: "bad_request" }, 400);
  if (audio.byteLength > MAX_BYTES) return json(request, { error: "too_large" }, 413);

  // Voice enrollment: the app can put your voice sample at the start of the audio. Whoever
  // speaks in that first stretch is you, and that stretch is cut from the result.
  const sampleSec = Math.max(0, Math.min(30, Number(request.headers.get("x-glinted-voice-sample-sec")) || 0));

  let dg: DgResponse | null = null;
  for (const mode of LANGUAGE_MODES) {
    try {
      const res = await fetch(DEEPGRAM_BASE + mode, {
        method: "POST",
        headers: { Authorization: `Token ${key}`, "Content-Type": type.split(";")[0] },
        body: audio,
        signal: AbortSignal.timeout(100_000),
      });
      if (res.status === 401 || res.status === 403) return json(request, { error: "not_configured" }, 503);
      if (res.status === 429) return json(request, { error: "busy" }, 503);
      if (res.status === 400) {
        console.error(`[transcribe] deepgram refused ${mode}, trying the next language mode`);
        continue;
      }
      if (!res.ok) {
        console.error(`[transcribe] deepgram ${res.status}`);
        return json(request, { error: "failed" }, 502);
      }
      dg = (await res.json()) as DgResponse;
      break;
    } catch {
      console.error("[transcribe] request failed");
      return json(request, { error: "failed" }, 502);
    }
  }
  if (!dg) return json(request, { error: "failed" }, 502);
  const channel = dg.results?.channels?.[0];
  const language = channel?.alternatives?.[0]?.languages?.[0] ?? channel?.detected_language ?? undefined;

  const all = dg.results?.utterances ?? [];
  // Drop the voice sample, and shift the times so they match the real recording.
  const utterances = sampleSec
    ? all
        .filter((u) => u.start >= sampleSec - 0.25)
        .map((u) => ({ ...u, start: Math.max(0, u.start - sampleSec), end: Math.max(0, u.end - sampleSec) }))
    : all;
  const durationSec = Math.max(1, Math.round((dg.metadata?.duration ?? 0) - sampleSec));

  const wordsBy = new Map<number, number>();
  for (const u of utterances) {
    const s = u.speaker ?? 0;
    wordsBy.set(s, (wordsBy.get(s) ?? 0) + (u.words?.length ?? u.transcript.split(/\s+/).length));
  }
  const ranked = [...wordsBy.entries()].sort((a, b) => b[1] - a[1]);
  // You are whoever spoke your voice sample; without one, whoever talked most.
  const sampleSpeakers = new Map<number, number>();
  if (sampleSec) {
    for (const u of all.filter((x) => x.end <= sampleSec + 0.5)) {
      const s = u.speaker ?? 0;
      sampleSpeakers.set(s, (sampleSpeakers.get(s) ?? 0) + (u.end - u.start));
    }
  }
  const enrolled = [...sampleSpeakers.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const matchedVoice = enrolled !== undefined && wordsBy.has(enrolled);
  const you = matchedVoice ? enrolled! : (ranked[0]?.[0] ?? 0);
  const mine = utterances.filter((u) => (u.speaker ?? 0) === you);
  const transcript = mine.length
    ? mine.map((u) => u.transcript.trim()).filter(Boolean).join(" ")
    : sampleSec
      ? ""
      : (channel?.alternatives?.[0]?.transcript ?? "").trim();
  // How long you actually spoke, for a fair words-per-minute.
  const speakingSec = Math.round(mine.reduce((a, u) => a + Math.max(0, u.end - u.start), 0));

  return Response.json(
    {
      transcript,
      durationSec,
      speakingSec: speakingSec || durationSec,
      speakers: Math.max(1, wordsBy.size),
      otherWords: ranked.filter(([s]) => s !== you).reduce((a, [, n]) => a + n, 0),
      language,
      matchedVoice,
      // When each of your utterances happened, so the app can jump to a moment in the audio.
      segments: mine
        .map((u) => ({ start: u.start, end: u.end, text: u.transcript.trim() }))
        .filter((u) => u.text),
    },
    { headers: corsHeaders(request) },
  );
}
