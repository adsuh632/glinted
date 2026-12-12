"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { askGlinted, CHAT_ERROR_COPY, SUGGESTIONS, type ChatError } from "@/lib/chat";
import { saveChat, useChat, useConversations, useSettings, type ChatMessage } from "@/lib/storage";
import { AiGlyph } from "@/components/AiGlyph";
import { Markdown } from "@/components/chat/Markdown";
import { ArrowUpIcon, PlusIcon } from "@/components/icons";
import { Avatar } from "@/components/Sidebar";

function Composer({
  onSend,
  busy,
  onStop,
  count,
  autoFocus,
}: {
  onSend: (text: string) => void;
  busy: boolean;
  onStop: () => void;
  count: number;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(180, el.scrollHeight)}px`;
  }, [text]);
  const send = () => {
    if (!text.trim() || busy) return;
    onSend(text.trim());
    setText("");
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="rounded-[24px] p-[1.5px] shadow-[var(--shadow-drawer)] focus-within:p-[2.5px]"
      style={{ background: "linear-gradient(120deg, var(--color-iris-3), var(--color-iris-2), var(--color-iris-4))" }}
    >
      <div className="rounded-[22.5px] bg-white px-4 pb-3 pt-3.5">
        <label htmlFor="ask-input" className="sr-only">Ask glinted</label>
        <textarea
          id="ask-input"
          ref={ref}
          rows={1}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Ask about your conversations, or how glinted works…"
          className="block max-h-[180px] w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none focus-visible:outline-none placeholder:text-muted"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 rounded-full bg-black/[0.04] px-2.5 py-1 text-[12px] text-muted">
            <AiGlyph kind="cube" size={14} />
            {count === 0 ? "No conversations yet" : `Can read your ${count} conversation${count === 1 ? "" : "s"}`}
          </p>
          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop answering"
              className="grid size-9 place-items-center rounded-full bg-ink text-on-ink"
            >
              <span className="size-3 rounded-[3px] bg-current" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Send"
              disabled={!text.trim()}
              className="grid size-9 place-items-center rounded-full bg-ink text-on-ink transition-opacity disabled:opacity-30"
            >
              <ArrowUpIcon width={17} height={17} />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function AskInner() {
  const settings = useSettings();
  const conversations = useConversations();
  const saved = useChat();
  const params = useSearchParams();
  const router = useRouter();
  const [streaming, setStreaming] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const autoSent = useRef(false);

  const messages = saved ?? [];
  const busy = streaming !== null;

  const send = useCallback(async (text: string) => {
    const history: ChatMessage[] = [...(saved ?? []).filter((m) => !m.error || m.content), { role: "user", content: text }];
    saveChat(history);
    setStreaming("");
    const ctrl = new AbortController();
    abort.current = ctrl;
    const res = await askGlinted(history, (t) => setStreaming(t), ctrl.signal);
    abort.current = null;
    setStreaming(null);
    const err: ChatError | undefined = res.error;
    if (!res.text && !err) {
      saveChat(history); // stopped before anything came back
      return;
    }
    saveChat([...history, { role: "assistant", content: res.text, error: err }]);
  }, [saved]);

  // Arriving from Home with ?q=: ask it once, then tidy the URL.
  useEffect(() => {
    const q = params.get("q");
    if (!q || autoSent.current || saved === null) return;
    autoSent.current = true;
    router.replace("/ask");
    send(q);
  }, [params, saved, router, send]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, streaming]);

  const firstName = settings?.name.trim().split(/\s+/)[0];
  const count = conversations?.length ?? 0;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-96px)] w-full max-w-[760px] flex-col px-5 pt-7 md:px-8 md:pt-10">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-[14px] font-medium text-muted">
          <AiGlyph kind="sphere" size={22} /> Ask glinted
        </p>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              abort.current?.abort();
              saveChat([]);
            }}
            className="flex items-center gap-1.5 rounded-full border border-border bg-white/70 px-3 py-1.5 text-[13px] font-medium hover:bg-white"
          >
            <PlusIcon width={14} height={14} /> New chat
          </button>
        )}
      </div>

      {messages.length === 0 && !busy ? (
        <section className="relative mt-6 flex flex-1 flex-col overflow-hidden rounded-[28px] px-6 pb-8 pt-10 md:px-10">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 opacity-80"
            style={{
              background:
                "radial-gradient(60% 70% at 20% 10%, var(--color-iris-2), transparent 70%), radial-gradient(60% 60% at 80% 30%, var(--color-iris-3), transparent 70%), radial-gradient(70% 60% at 50% 100%, var(--color-iris-4), transparent 70%)",
              maskImage: "linear-gradient(#000 40%, transparent)",
            }}
          />
          <AiGlyph kind="sphere" size={64} />
          <p className="mt-6 text-[15px] text-muted">Hi{firstName ? `, ${firstName}` : ""}.</p>
          <h1 className="mt-1 max-w-[520px] font-display text-[34px] leading-[1.08] md:text-[44px]">
            What do you want to know about how you talk?
          </h1>
          <p className="mt-3 max-w-[480px] text-[14.5px] text-muted">
            Ask for a reflection on a conversation, a pattern across them, or how anything in glinted works.
          </p>
          <ul className="mt-8 flex flex-wrap gap-2.5">
            {SUGGESTIONS.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-[18px] rounded-bl-[6px] border border-white/80 bg-white/85 px-4 py-2.5 text-left text-[14px] shadow-[var(--shadow-card)] transition-transform duration-150 hover:-translate-y-0.5"
                  style={{ rotate: `${[-1.5, 1, -0.5, 1.5, -1][i % 5]}deg` }}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <ol className="mt-6 flex flex-1 flex-col gap-6 pb-6" aria-live="polite" aria-busy={busy}>
          {messages.map((m, i) => (
            <Bubble key={i} m={m} name={settings?.name ?? ""} onRetry={i === messages.length - 1 && m.error ? () => {
              const lastUser = [...messages].reverse().find((x) => x.role === "user");
              if (!lastUser) return;
              saveChat(messages.slice(0, -2));
              send(lastUser.content);
            } : undefined} />
          ))}
          {busy && (
            <li className="flex gap-3">
              <AiGlyph kind="sphere" size={28} thinking={!streaming} className="mt-0.5" />
              <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
                {streaming ? (
                  <Markdown text={streaming} />
                ) : (
                  <p className="shimmer-text text-muted">Reading your conversations…</p>
                )}
              </div>
            </li>
          )}
          <div ref={bottom} />
        </ol>
      )}

      <div className="sticky bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 mt-4 pb-2 md:bottom-4">
        <Composer onSend={send} busy={busy} onStop={() => abort.current?.abort()} count={count} autoFocus />
      </div>
    </div>
  );
}

function Bubble({ m, name, onRetry }: { m: ChatMessage; name: string; onRetry?: () => void }) {
  if (m.role === "user")
    return (
      <li className="flex justify-end gap-3">
        <p className="max-w-[80%] whitespace-pre-wrap rounded-[20px] rounded-br-[6px] bg-ink px-4 py-2.5 text-[15px] text-on-ink">
          {m.content}
        </p>
        <span className="hidden sm:block"><Avatar name={name} size={30} /></span>
      </li>
    );
  return (
    <li className="flex gap-3">
      <AiGlyph kind="sphere" size={28} className="mt-0.5" />
      <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
        {m.content && <Markdown text={m.content} />}
        {m.error && (
          <div role="alert" className="mt-2 rounded-[12px] border border-warning/30 bg-warning/[0.05] px-3 py-2 text-[13.5px]">
            {CHAT_ERROR_COPY[m.error as ChatError] ?? CHAT_ERROR_COPY.failed}
            {onRetry && (
              <button type="button" onClick={onRetry} className="ml-2 font-medium underline underline-offset-4">
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export default function AskPage() {
  return (
    <Suspense>
      <AskInner />
    </Suspense>
  );
}
