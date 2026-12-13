import { ChatRequestSchema, STREAM_ERROR } from "@/lib/chat-schema";
import { describeError, getClaude } from "@/lib/server/anthropic";
import { CHAT_SYSTEM, chatLibrary } from "@/lib/server/chat-prompt";

export const maxDuration = 120;

/**
 * POST /api/chat
 * Answers questions about glinted and about the user's own conversations. The browser
 * sends the conversations it has saved with each question (there is no database), and
 * the answer streams back as plain text. Nothing is logged or stored here.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 2_000_000) return Response.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const { messages, context } = parsed.data;

  const claude = await getClaude();
  if (!claude) return Response.json({ error: "not_configured" }, { status: 503 });

  // The library goes first, in its own cached block, so follow-up questions in the same
  // chat reuse it instead of paying for every transcript again.
  const [first, ...rest] = messages;
  const apiMessages = [
    {
      role: "user" as const,
      content: [
        { type: "text" as const, text: chatLibrary(context), cache_control: { type: "ephemeral" as const } },
        { type: "text" as const, text: first.content },
      ],
    },
    ...rest.map((m) => ({ role: m.role, content: m.content })),
  ];

  const stream = claude.client.messages.stream({
    model: claude.model,
    max_tokens: 8000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    system: [{ type: "text", text: CHAT_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: apiMessages,
  });

  const encoder = new TextEncoder();
  const body2 = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") controller.enqueue(encoder.encode(`${STREAM_ERROR}refusal`));
      } catch (err) {
        const kind = describeError(err);
        console.error(`[chat] failed: ${kind}`); // never log the question or transcripts
        controller.enqueue(
          encoder.encode(`${STREAM_ERROR}${kind === "auth" || kind === "no_credits" ? "not_configured" : kind === "rate_limit" ? "busy" : "failed"}`),
        );
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body2, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
