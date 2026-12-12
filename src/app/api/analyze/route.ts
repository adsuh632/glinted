import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  AnalyzeRequestSchema,
  ModelOutputSchema,
  validateModelOutput,
  type ModelOutput,
} from "@/lib/analysis";
import { describeError, getClient, MODEL } from "@/lib/server/anthropic";
import { ANALYZE_SYSTEM, analyzeUserMessage } from "@/lib/server/prompts";

export const maxDuration = 120;

/**
 * POST /api/analyze
 * Server-side only: the API key never reaches the browser. Transcripts are sent to the
 * model for analysis and are not logged or stored here.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const input = parsed.data;

  const client = getClient();
  if (!client) return Response.json({ error: "not_configured" }, { status: 503 });

  const messages: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: analyzeUserMessage(input) },
  ];

  // One try plus one retry. On a bad output, the retry says exactly what was wrong.
  for (let attempt = 0; attempt < 2; attempt++) {
    let output: ModelOutput | null = null;
    try {
      const res = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: ANALYZE_SYSTEM, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "medium", format: betaZodOutputFormat(ModelOutputSchema) },
        messages,
      });
      if (res.stop_reason === "refusal") {
        return Response.json({ error: "analysis_failed" }, { status: 502 });
      }
      output = res.parsed_output ?? null;
    } catch (err) {
      const kind = describeError(err);
      console.error(`[analyze] attempt ${attempt + 1} failed: ${kind}`); // never log the transcript
      if (kind === "auth") return Response.json({ error: "not_configured" }, { status: 503 });
      if (kind === "rate_limit") return Response.json({ error: "busy" }, { status: 503 });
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
    if (result.ok) return Response.json(result.value);

    console.error(`[analyze] attempt ${attempt + 1} invalid: ${result.reason}`);
    messages.push(
      { role: "assistant", content: JSON.stringify(output) },
      {
        role: "user",
        content: `That reply had a problem: ${result.reason} Please return the full JSON again, fixed.`,
      },
    );
  }

  return Response.json({ error: "analysis_failed" }, { status: 502 });
}
