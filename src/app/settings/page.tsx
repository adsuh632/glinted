"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { buildSamples } from "@/lib/sample-data";
import {
  addConversations,
  deleteAllData,
  removeSamples,
  saveSettings,
  useConversations,
  useSettings,
} from "@/lib/storage";
import { DEFAULT_CRUTCH_WORDS } from "@/lib/types";
import { PriorityPicker } from "@/components/PriorityPicker";
import { Button, Card, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { CloseIcon } from "@/components/icons";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <h2 className="text-[16px] font-semibold">{title}</h2>
      <p className="mt-1 text-[14px] text-muted">{description}</p>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export default function SettingsPage() {
  const settings = useSettings();
  const conversations = useConversations();
  const [status, setStatus] = useState("");
  const [word, setWord] = useState("");
  const [wordError, setWordError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function announce(ok: boolean, msg = "Saved") {
    setStatus(ok ? msg : "Couldn't save on this device.");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(""), 2000);
  }

  if (!settings || !conversations) {
    return (
      <PageBody className="max-w-[880px]">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="mt-8 h-64" />
        <Skeleton className="mt-4 h-40" />
      </PageBody>
    );
  }

  const hasSamples = conversations.some((c) => c.isSample);
  const isDefaultList =
    settings.crutchWords.length === DEFAULT_CRUTCH_WORDS.length &&
    DEFAULT_CRUTCH_WORDS.every((w) => settings.crutchWords.includes(w));

  function addWord(e: FormEvent) {
    e.preventDefault();
    const w = word.trim().replace(/\s+/g, " ");
    if (!w) return;
    if (settings!.crutchWords.some((x) => x.toLowerCase() === w.toLowerCase())) {
      setWordError(`“${w}” is already on your list.`);
      return;
    }
    announce(saveSettings({ crutchWords: [...settings!.crutchWords, w] }), `Added “${w}”`);
    setWord("");
    setWordError("");
  }

  return (
    <PageBody className="max-w-[880px]">
      <PageHeader
        title="Settings"
        subtitle="You decide what good sounds like. Changes apply everywhere right away."
        right={
          <p aria-live="polite" className="text-[13px] font-medium text-accent">
            {status}
          </p>
        }
      />

      <div className="mt-8 flex flex-col gap-4">
        <Section
          title="Your priorities"
          description="Pick 1–3. Only these get flagged or tracked as progress. Everything else stays neutral. Your first pick sets the weekly focus."
        >
          <PriorityPicker
            minOne
            value={settings.priorities}
            onChange={(priorities) => announce(saveSettings({ priorities }))}
          />
        </Section>

        <Section
          title="Crutch words"
          description="The words and phrases we count. Counts are worked out on this device, never by the AI."
        >
          <ul className="flex flex-wrap gap-2" aria-label="Your crutch words">
            {settings.crutchWords.map((w) => (
              <li
                key={w}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-bg py-1 pl-3 pr-1 text-[14px]"
              >
                {w}
                <button
                  type="button"
                  aria-label={`Remove “${w}”`}
                  onClick={() =>
                    announce(
                      saveSettings({ crutchWords: settings.crutchWords.filter((x) => x !== w) }),
                      `Removed “${w}”`,
                    )
                  }
                  className="grid size-6 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.06] hover:text-ink"
                >
                  <CloseIcon width={13} height={13} />
                </button>
              </li>
            ))}
            {settings.crutchWords.length === 0 && (
              <li className="text-[14px] text-muted">No crutch words. Add one below.</li>
            )}
          </ul>

          <form onSubmit={addWord} className="mt-4 flex flex-wrap items-start gap-2">
            <div>
              <label htmlFor="new-word" className="sr-only">Add a crutch word</label>
              <input
                id="new-word"
                value={word}
                onChange={(e) => {
                  setWord(e.target.value);
                  setWordError("");
                }}
                placeholder="Add a word, like “honestly”"
                maxLength={40}
                aria-invalid={!!wordError}
                aria-describedby={wordError ? "new-word-error" : undefined}
                className="w-64 rounded-[10px] border border-border bg-card px-3 py-2 text-[14px] placeholder:text-muted"
              />
              {wordError && (
                <p id="new-word-error" className="mt-1.5 text-[13px] text-warning">
                  {wordError}
                </p>
              )}
            </div>
            <Button type="submit" variant="secondary" disabled={!word.trim()}>
              Add
            </Button>
            {!isDefaultList && (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  announce(saveSettings({ crutchWords: DEFAULT_CRUTCH_WORDS }), "Reset to defaults")
                }
              >
                Reset to defaults
              </Button>
            )}
          </form>
        </Section>

        <Section
          title="Sample conversations"
          description="Three example conversations so you can look around without recording."
        >
          {hasSamples ? (
            <Button variant="secondary" onClick={() => announce(removeSamples(), "Samples removed")}>
              Remove samples
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => announce(addConversations(buildSamples()), "Samples added")}
            >
              Add samples
            </Button>
          )}
        </Section>

        <Section
          title="Your data"
          description="Conversations and settings are saved only in this browser. Transcripts are sent to the AI for analysis and aren't stored there. Deleting removes everything from this device and can't be undone."
        >
          {!confirmDelete ? (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete all data
            </Button>
          ) : (
            <div
              role="alertdialog"
              aria-labelledby="confirm-delete-title"
              className="rounded-[12px] border border-warning/30 bg-warning/[0.04] p-4"
            >
              <p id="confirm-delete-title" className="text-[14px] font-medium">
                Delete {conversations.length} conversation{conversations.length === 1 ? "" : "s"} and
                your settings?
              </p>
              <p className="mt-1 text-[13px] text-muted">You&apos;ll start over from the first screen.</p>
              <div className="mt-3 flex gap-2">
                <Button
                  autoFocus
                  className="bg-warning hover:bg-warning/90"
                  onClick={() => deleteAllData()}
                >
                  Delete everything
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </Section>
      </div>
    </PageBody>
  );
}
