import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { PatternsModelSchema, PatternsRequestSchema, PatternsResponseSchema } from "@/lib/patterns-schema";
import { describeError, getClaude } from "@/lib/server/anthropic";
import { PATTERNS_SYSTEM } from "@/lib/server/prompts";

export const maxDuration = 60;

/**
 * POST /api/patterns
 * Receives only summary numbers (counts, rates, section kinds, vague words). Never transcripts.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 60_000) return Response.json({ error: "bad_request" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = PatternsRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const summary = parsed.data;

  const claude = await getClaude();
  if (!claude) return Response.json({ error: "not_configured" }, { status: 503 });

  const messages: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: `<summary>\n${JSON.stringify(summary, null, 2)}\n</summary>` },
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await claude.client.beta.messages.parse({
        model: claude.model,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: PATTERNS_SYSTEM, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "low", format: betaZodOutputFormat(PatternsModelSchema) },
        messages,
      });
      const out = res.parsed_output;
      if (out) {
        const cleaned = {
          patterns: out.patterns.filter((p) => summary.priorities.includes(p.priority)).slice(0, 3),
          weeklyFocus: out.weeklyFocus,
          newWords: out.newWords.slice(0, 5),
        };
        const valid = PatternsResponseSchema.safeParse(cleaned);
        if (valid.success) return Response.json(valid.data);
        messages.push(
          { role: "assistant", content: JSON.stringify(out) },
          {
            role: "user",
            content:
              "That reply had a problem: return 1 to 3 patterns tied only to the listed priorities, a weeklyFocus, and exactly 5 newWords. Please return the full JSON again.",
          },
        );
      }
    } catch (err) {
      const kind = describeError(err);
      console.error(`[patterns] attempt ${attempt + 1} failed: ${kind}`);
      if (kind === "auth") return Response.json({ error: "not_configured" }, { status: 503 });
      if (kind === "rate_limit") return Response.json({ error: "busy" }, { status: 503 });
      if (kind === "no_credits") return Response.json({ error: "not_configured" }, { status: 503 });
    }
  }
  return Response.json({ error: "patterns_failed" }, { status: 502 });
}
