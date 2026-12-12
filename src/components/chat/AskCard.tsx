"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SUGGESTIONS } from "@/lib/chat";
import { AiGlyph } from "../AiGlyph";
import { ArrowUpIcon } from "../icons";

/** A small way into Ask glinted from Home: type a question or tap a suggestion. */
export function AskCard() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const go = (text: string) => router.push(`/ask?q=${encodeURIComponent(text)}`);
  return (
    <div className="glass relative overflow-hidden rounded-card border border-white/80 p-5 shadow-[var(--shadow-card)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60"
        style={{ background: "linear-gradient(120deg, var(--color-iris-3), var(--color-iris-2) 45%, var(--color-iris-4))", maskImage: "linear-gradient(#000, transparent)" }}
      />
      <p className="relative flex items-center gap-2 text-[15px] font-semibold">
        <AiGlyph kind="sphere" size={24} />
        Ask glinted
      </p>
      <form
        className="relative mt-3 flex items-center gap-2 rounded-full border border-border bg-white/90 py-1 pl-4 pr-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) go(q.trim());
        }}
      >
        <label htmlFor="ask-home" className="sr-only">Ask about your conversations</label>
        <input
          id="ask-home"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask about how you talk…"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] outline-none focus-visible:outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          aria-label="Ask"
          disabled={!q.trim()}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-on-ink transition-opacity disabled:opacity-30"
        >
          <ArrowUpIcon width={15} height={15} />
        </button>
      </form>
      <div className="relative mt-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.slice(0, 2).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => go(s)}
            className="rounded-full bg-black/[0.04] px-3 py-1 text-[12.5px] text-muted transition-colors hover:bg-black/[0.07] hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
