"use client";

import { useState } from "react";
import type { AdmireResponse } from "@/lib/admire";
import { getConversations, saveAdmired, useAdmired } from "@/lib/storage";
import { newId } from "@/lib/pipeline";
import { Button, Card } from "@/components/ui";
import { AiGlyph } from "@/components/AiGlyph";

const ERRORS: Record<string, string> = {
  not_configured: "The AI isn't set up on this server yet, so it can't read the transcript.",
  busy: "The AI is busy. Try again in a minute.",
  too_large: "That transcript is too long. Paste a shorter part, up to about 3,000 words.",
  bad_request: "Paste at least a few sentences of what they said.",
  failed: "Couldn't find pointers this time. Try again, or paste a different part.",
};

/** A few of your own recent lines, so the "in your words" examples sound like you. */
function yourWords() {
  return getConversations()
    .filter((c) => !c.isSample)
    .slice(0, 3)
    .map((c) => c.transcript.slice(0, 600))
    .join("\n")
    .slice(0, 2500);
}

/** "Learn from a speaker you admire": paste their transcript, get 3–5 moves to try in your own words. */
export function AdmireSection() {
  const saved = useAdmired();
  const [speaker, setSpeaker] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaker: speaker.trim(), transcript: text.trim(), yourWords: yourWords() }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.pointers) {
        setError(ERRORS[j?.error] ?? ERRORS.failed);
        return;
      }
      const item = { ...(j as AdmireResponse), id: newId(), speaker: speaker.trim() || "A speaker you admire", at: Date.now() };
      saveAdmired([item, ...(saved ?? [])].slice(0, 10));
      setOpen(item.id);
      setText("");
      setSpeaker("");
    } catch {
      setError(navigator.onLine === false ? "You're offline." : ERRORS.failed);
    } finally {
      setBusy(false);
    }
  }

  const tooShort = text.trim().length < 80;

  return (
    <section aria-labelledby="admire">
      <h2 id="admire" className="text-[16px] font-semibold">Learn from a speaker you admire</h2>
      <p className="mt-1 text-[13px] text-muted">
        Paste what someone said in a talk, podcast or video. Glinted pulls out what makes them easy to follow, and
        how it could sound in your words.
      </p>
      <Card className="mt-3 p-5">
        <label htmlFor="admire-name" className="text-[13px] font-medium">
          Who is it? <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="admire-name"
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          maxLength={80}
          placeholder="Their name"
          className="mt-1.5 w-full rounded-[12px] border border-border bg-card px-3 py-2 text-[14px] placeholder:text-muted"
        />
        <label htmlFor="admire-text" className="mt-4 block text-[13px] font-medium">
          What they said
        </label>
        <textarea
          id="admire-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={20000}
          rows={5}
          placeholder="Paste a transcript. Most video sites can show one."
          className="mt-1.5 w-full resize-y rounded-[12px] border border-border bg-card px-3 py-2 text-[14px] leading-relaxed placeholder:text-muted"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-muted" aria-live="polite">
            {busy ? "Reading it…" : error || "Their words go to the AI for this and aren't stored there. The pointers stay on this device."}
          </p>
          <Button onClick={run} disabled={busy || tooShort}>
            {busy ? "Reading…" : "Find what to try"}
          </Button>
        </div>
      </Card>

      {!!saved?.length && (
        <ul className="mt-3 flex flex-col gap-3">
          {saved.map((s) => {
            const shown = open === s.id;
            return (
              <li key={s.id}>
                <Card className="p-5">
                  <button
                    type="button"
                    aria-expanded={shown}
                    onClick={() => setOpen(shown ? null : s.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    <AiGlyph kind="flower" size={20} className="mt-0.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{s.speaker}</span>
                      <span className="mt-0.5 block text-[13.5px] text-muted">{s.summary}</span>
                    </span>
                    <span className="shrink-0 text-[12.5px] text-muted">{shown ? "Hide" : `${s.pointers.length} pointers`}</span>
                  </button>
                  {shown && (
                    <ol className="mt-4 flex flex-col gap-4 border-t border-border pt-4">
                      {s.pointers.map((p, i) => (
                        <li key={i}>
                          <p className="text-[14px] font-semibold">{p.title}</p>
                          <p className="mt-1 text-[13px] text-muted">
                            <span className="font-medium text-ink/80">They said:</span> “{p.fromThem}”
                          </p>
                          <p className="mt-1 rounded-[10px] bg-accent-tint px-3 py-2 text-[13.5px]">
                            <span className="font-medium">In your words:</span> {p.inYourWords}
                          </p>
                        </li>
                      ))}
                      <li>
                        <button
                          type="button"
                          onClick={() => saveAdmired((saved ?? []).filter((x) => x.id !== s.id))}
                          className="text-[12.5px] text-muted underline-offset-4 hover:text-ink hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    </ol>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
