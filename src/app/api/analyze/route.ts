import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  AnalyzeRequestSchema,
  ModelOutputSchema,
  validateModelOutput,
  type AnalyzeRequest,
  type AnalyzeResponse,
  type ModelOutput,
} from "@/lib/analysis";
import type { ProgressEvent, Stage } from "@/lib/progress";
import { describeError, getClient, MODEL } from "@/lib/server/anthropic";
import { corsHeaders, json, preflight } from "@/lib/server/cors";
import { ANALYZE_SYSTEM, analyzeUserMessage } from "@/lib/server/prompts";

export const maxDuration = 120;

type Outcome = { ok: true; value: AnalyzeResponse } | { ok: false; error: string; status: number };
type OnStage = (stage: Stage, moments?: number, stories?: number) => void;

/**
 * Works out how far along the answer is from the JSON streaming in. The model writes the
 * keys in schema order (title, sections, flags with their versions, vagueWords), so each
 * key appearing is a real step, not a timer.
 */
function tracker(onStage: OnStage) {
  let text = "";
  let last: Stage = "reading";
  let moments = 0;
  let stories = 0;
  return (delta: string) => {
    text += delta;
    let next: Stage = last;
    if (text.includes('"vagueWords"')) next = "finishing";
    else if (text.includes('"versions"')) next = "versions";
    else if (text.includes('"flags"')) next = "moments";
    else if (text.includes('"sections"')) next = "sections";
    const count = (text.match(/"quote"\s*:/g) ?? []).length;
    // Each section ("story") has a label; count them as they stream in.
    const s = next === "sections" ? (text.match(/"label"\s*:/g) ?? []).length : stories;
    if (next !== last || (next === "moments" || next === "versions") && count !== moments || s !== stories) {
      last = next;
      moments = count;
      stories = s;
      onStage(next, count || undefined, s || undefined);
    }
  };
}

async function runAnalysis(input: AnalyzeRequest, onStage: OnStage): Promise<Outcome> {
  const client = getClient();
  if (!client) return { ok: false, error: "not_configured", status: 503 };

  const messages: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: analyzeUserMessage(input) },
  ];

  // One try plus one retry. On a bad output, the retry says exactly what was wrong.
  for (let attempt = 0; attempt < 2; attempt++) {
    onStage("reading");
    let output: ModelOutput | null = null;
    try {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: ANALYZE_SYSTEM, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "medium", format: betaZodOutputFormat(ModelOutputSchema) },
        messages,
      });
      const track = tracker(onStage);
      stream.on("text", (delta) => track(delta));
      const res = await stream.finalMessage();
      if (res.stop_reason === "refusal") return { ok: false, error: "analysis_failed", status: 502 };
      output = (res.parsed_output as ModelOutput | null | undefined) ?? null;
    } catch (err) {
      const kind = describeError(err);
      console.error(`[analyze] attempt ${attempt + 1} failed: ${kind}`); // never log the transcript
      if (kind === "auth") return { ok: false, error: "not_configured", status: 503 };
      if (kind === "rate_limit") return { ok: false, error: "busy", status: 503 };
      continue;
    }

    if (!output) {
      messages.push({
        role: "user",
        content: "Your previous reply wasn't valid JSON for the schema. Reply again with JSON only.",
      });
      continue;
    }

    const result = validateModelOutput(input.transcript, input.priorities, output);
    if (result.ok) return { ok: true, value: result.value };

    console.error(`[analyze] attempt ${attempt + 1} invalid: ${result.reason}`);
    messages.push(
      { role: "assistant", content: JSON.stringify(output) },
      {
        role: "user",
        content: `That reply had a problem: ${result.reason} Please return the full JSON again, fixed.`,
      },
    );
  }
  return { ok: false, error: "analysis_failed", status: 502 };
}

export function OPTIONS(request: Request) {
  return preflight(request);
}

/**
 * POST /api/analyze
 * Server-side only: the API key never reaches the browser. Transcripts are sent to the
 * model for analysis and are not logged or stored here.
 *
 * With `Accept: application/x-ndjson`, the response is a stream of progress lines
 * ({type:"stage"}), ending with {type:"result"} or {type:"error"}. Otherwise it's plain JSON.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(request, { error: "bad_request" }, 400);
  }
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) return json(request, { error: "bad_request" }, 400);
  const input = parsed.data;

  if (!getClient()) return json(request, { error: "not_configured" }, 503);

  if (!(request.headers.get("accept") ?? "").includes("application/x-ndjson")) {
    const out = await runAnalysis(input, () => {});
    return out.ok ? json(request, out.value) : json(request, { error: out.error }, out.status);
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ProgressEvent) => controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
      try {
        const out = await runAnalysis(input, (stage, moments, stories) => send({ type: "stage", stage, moments, stories }));
        send(out.ok ? { type: "result", data: out.value } : { type: "error", error: out.error });
      } catch {
        send({ type: "error", error: "analysis_failed" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(request) },
  });
}
