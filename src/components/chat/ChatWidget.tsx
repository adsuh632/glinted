"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { askGlinted, CHAT_ERROR_COPY, SUGGESTIONS, type ChatError } from "@/lib/chat";
import { saveChat, useChat, useConversations, useSettings, type ChatMessage } from "@/lib/storage";
import { useDrawerOpen } from "@/lib/ui-store";
import { useDismiss } from "@/lib/use-dismiss";
import { AiGlyph } from "../AiGlyph";
import { ArrowUpIcon, AskIcon, CloseIcon, PlusIcon } from "../icons";
import { Markdown } from "./Markdown";

/**
 * Ask Glinted, as a floating chat: a round button in the bottom-right corner of every
 * screen that opens a small popover (a bottom sheet on phones). Same chat, same API as
 * before; only the container changed. It steps aside while a moment's drawer is open.
 */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const drawerOpen = useDrawerOpen();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => button.current?.focus());
  }, []);
  useDismiss(open, close, [panel, button]);

  // The drawer takes the right side; don't sit on top of it.
  const visible = !drawerOpen;
  const shown = open && visible;

  return (
    <>
      {visible && (
        <button
          ref={button}
          type="button"
          aria-label="Ask Glinted"
          aria-expanded={shown}
          aria-controls="ask-glinted"
          onClick={() => setOpen((o) => !o)}
          className={`ask-glow fixed right-4 z-40 flex items-center rounded-full bg-pill text-[#fff] transition-transform duration-150 hover:scale-105 bottom-[calc(140px+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 ${
            shown ? "max-md:hidden size-14 justify-center" : "h-14 gap-2.5 pl-2 pr-5"
          }`}
        >
          {shown ? (
            <CloseIcon width={22} height={22} />
          ) : (
            <>
              <span aria-hidden className="orb orb-drift size-10" />
              <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                <AskIcon width={17} height={17} />
                Ask Glinted
              </span>
            </>
          )}
        </button>
      )}
      {shown && (
        <>
          <div aria-hidden className="fade-in fixed inset-0 z-50 bg-[#0b0b10]/30 md:hidden" />
          <div
            ref={panel}
            id="ask-glinted"
            role="dialog"
            aria-label="Ask Glinted"
            className="drawer-in fixed inset-x-0 bottom-0 z-50 flex h-[82dvh] flex-col overflow-hidden rounded-t-[24px] border border-border bg-card shadow-drawer md:inset-x-auto md:bottom-[88px] md:right-6 md:h-[480px] md:max-h-[calc(100dvh-120px)] md:w-[360px] md:rounded-[22px]"
            onClick={(e) => {
              // Following a link to a conversation closes the chat so the page shows.
              if ((e.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <ChatPanel onClose={close} />
          </div>
        </>
      )}
    </>
  );
}

function ChatPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const conversations = useConversations();
  const saved = useChat();
  const [streaming, setStreaming] = useState<string | null>(null);
  const [text, setText] = useState("");
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const messages = saved ?? [];
  const busy = streaming !== null;
  const count = conversations?.length ?? 0;
  const firstName = settings?.name.trim().split(/\s+/)[0];

  useEffect(() => input.current?.focus(), []);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, streaming]);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(120, el.scrollHeight)}px`;
  }, [text]);

  const send = useCallback(
    async (q: string) => {
      const history: ChatMessage[] = [...(saved ?? []).filter((m) => !m.error || m.content), { role: "user", content: q }];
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
    },
    [saved],
  );

  function submit() {
    const q = text.trim();
    if (!q || busy) return;
    setText("");
    send(q);
  }

  return (
    <>
      <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-black/15 md:hidden" />
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <AiGlyph kind="sphere" size={22} /> Ask Glinted
        </h2>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              aria-label="New chat"
              title="New chat"
              onClick={() => {
                abort.current?.abort();
                saveChat([]);
                input.current?.focus();
              }}
              className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-black/[0.05] hover:text-ink"
            >
              <PlusIcon width={16} height={16} />
            </button>
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-black/[0.05] hover:text-ink"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>
      </header>

      <ol ref={list} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && !busy && (
          <li>
            <p className="text-[14px] text-muted">Hi{firstName ? `, ${firstName}` : ""}.</p>
            <p className="mt-0.5 text-[17px] font-semibold leading-snug">What do you want to know about how you talk?</p>
            <p className="mt-1.5 text-[13px] text-muted">
              Ask for a reflection on a conversation, a pattern across them, or how anything here works.
            </p>
            <ul className="mt-4 flex flex-col items-start gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-[16px] rounded-bl-[6px] border border-border bg-white/80 px-3 py-2 text-left text-[13.5px] transition-colors hover:bg-white"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        )}
        {messages.map((m, i) => (
          <Bubble
            key={i}
            m={m}
            onRetry={
              i === messages.length - 1 && m.error
                ? () => {
                    const lastUser = [...messages].reverse().find((x) => x.role === "user");
                    if (!lastUser) return;
                    saveChat(messages.slice(0, -2));
                    send(lastUser.content);
                  }
                : undefined
            }
          />
        ))}
        {busy && (
          <li className="flex gap-2.5">
            <AiGlyph kind="sphere" size={22} thinking={!streaming} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1 text-[14px] leading-relaxed">
              {streaming ? <Markdown text={streaming} /> : <p className="shimmer-text text-muted">Reading your conversations…</p>}
            </div>
          </li>
        )}
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="shrink-0 border-t border-border px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 md:pb-3"
      >
        <div className="flex items-end gap-2 rounded-[18px] border border-border bg-white/80 py-1.5 pl-3.5 pr-1.5 focus-within:border-accent">
          <label htmlFor="ask-input" className="sr-only">Message Ask Glinted</label>
          <textarea
            id="ask-input"
            ref={input}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={count ? `Ask about your ${count} conversation${count === 1 ? "" : "s"}…` : "Ask how Glinted works…"}
            className="block max-h-[120px] min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[14px] leading-relaxed outline-none focus-visible:outline-none placeholder:text-muted"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => abort.current?.abort()}
              aria-label="Stop answering"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-pill text-[#fff]"
            >
              <span className="size-2.5 rounded-[2px] bg-current" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Send"
              disabled={!text.trim()}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-pill text-[#fff] transition-opacity disabled:opacity-30"
            >
              <ArrowUpIcon width={16} height={16} />
            </button>
          )}
        </div>
      </form>
    </>
  );
}

function Bubble({ m, onRetry }: { m: ChatMessage; onRetry?: () => void }) {
  if (m.role === "user")
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-[18px] rounded-br-[6px] bg-pill px-3.5 py-2 text-[14px] text-[#fff]">
          {m.content}
        </p>
      </li>
    );
  return (
    <li className="flex gap-2.5">
      <AiGlyph kind="sphere" size={22} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[14px] leading-relaxed">
        {m.content && <Markdown text={m.content} />}
        {m.error && (
          <div role="alert" className="mt-2 rounded-[12px] border border-warning/30 bg-warning/[0.05] px-3 py-2 text-[13px]">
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
