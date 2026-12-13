import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AdmireModelSchema, AdmireRequestSchema, AdmireResponseSchema } from "@/lib/admire";
import { describeError, getClaude } from "@/lib/server/anthropic";
import { ADMIRE_SYSTEM } from "@/lib/server/prompts";

export const maxDuration = 60;

/**
 * POST /api/admire
 * A pasted transcript of a speaker you admire, plus a few of your own lines, in; 3–5 pointers
 * out. Nothing is stored or logged here.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 40_000) return Response.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = AdmireRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const input = parsed.data;

  const claude = await getClaude();
  if (!claude) return Response.json({ error: "not_configured" }, { status: 503 });

  const content = `Speaker: ${input.speaker || "(not named)"}

<their_transcript>
${input.transcript}
</their_transcript>

<my_words>
${input.yourWords || "(none yet)"}
</my_words>`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await claude.client.beta.messages.parse({
        model: claude.model,
        max_tokens: 6000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: ADMIRE_SYSTEM, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "low", format: betaZodOutputFormat(AdmireModelSchema) },
        messages: [{ role: "user", content }],
      });
      const out = res.parsed_output;
      const valid = out && AdmireResponseSchema.safeParse({ summary: out.summary, pointers: out.pointers.slice(0, 5) });
      if (valid && valid.success) return Response.json(valid.data);
    } catch (err) {
      const kind = describeError(err);
      console.error(`[admire] attempt ${attempt + 1} failed: ${kind}`); // never log the transcript
      if (kind === "auth" || kind === "no_credits") return Response.json({ error: "not_configured" }, { status: 503 });
      if (kind === "rate_limit") return Response.json({ error: "busy" }, { status: 503 });
    }
  }
  return Response.json({ error: "failed" }, { status: 502 });
}
