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
import { AUDIO_RETENTION, DEFAULT_CRUTCH_WORDS, PALETTES, type ThemePref } from "@/lib/types";
import { clearAudio, pruneAudio } from "@/lib/audio-store";
import { PALETTE_INFO } from "@/lib/theme";
import { Avatar } from "@/components/Sidebar";
import { PriorityPicker } from "@/components/PriorityPicker";
import { Button, Card, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { CloseIcon } from "@/components/icons";

function Section({
  title,
  description,
  children,
  id,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <Card className="scroll-mt-6 p-6" id={id}>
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
  const [confirmAudio, setConfirmAudio] = useState(false);
  const [name, setName] = useState<string | null>(null);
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
        <Section id="profile" title="Profile" description="What Glinted calls you. It stays on this device.">
          <form
            className="flex flex-wrap items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (name != null) announce(saveSettings({ name: name.trim().slice(0, 40) }));
            }}
          >
            <Avatar name={name ?? settings.name} size={48} />
            <label htmlFor="your-name" className="sr-only">Your name</label>
            <input
              id="your-name"
              value={name ?? settings.name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => name != null && name.trim() !== settings.name && announce(saveSettings({ name: name.trim().slice(0, 40) }))}
              placeholder="Your first name"
              maxLength={40}
              autoComplete="given-name"
              className="w-64 rounded-[10px] border border-border bg-card px-3 py-2 text-[14px] placeholder:text-muted"
            />
            <Button type="submit" variant="secondary" disabled={name == null || name.trim() === settings.name}>
              Save
            </Button>
          </form>
        </Section>

        <Section title="Appearance" description="Light or dark, and a color palette to experiment with.">
          <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-border bg-white/70 p-1">
            {(["system", "light", "dark"] as ThemePref[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={settings.theme === t}
                onClick={() => announce(saveSettings({ theme: t }))}
                className={`rounded-full px-4 py-1.5 text-[13.5px] capitalize transition-colors duration-150 ${
                  settings.theme === t ? "bg-ink text-on-ink" : "text-muted hover:text-ink"
                }`}
              >
                {t === "system" ? "Match device" : t}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Color palette" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PALETTES.map((p) => {
              const on = settings.palette === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => announce(saveSettings({ palette: p }))}
                  className={`flex items-center gap-3 rounded-[16px] border p-3 text-left transition-colors duration-150 ${
                    on ? "border-accent bg-accent-tint" : "border-border bg-white/70 hover:bg-white"
                  }`}
                >
                  <span
                    aria-hidden
                    className="size-10 shrink-0 rounded-full"
                    style={{
                      background: `radial-gradient(circle at 30% 28%, rgb(255 255 255 / 0.9), transparent 34%), radial-gradient(circle at 72% 72%, ${PALETTE_INFO[p].swatch[2]}, transparent 60%), radial-gradient(circle at 24% 80%, ${PALETTE_INFO[p].swatch[3]}, transparent 60%), linear-gradient(135deg, ${PALETTE_INFO[p].swatch[0]}, ${PALETTE_INFO[p].swatch[1]})`,
                    }}
                  />
                  <span className="text-[14px] font-medium">{PALETTE_INFO[p].label}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section
          id="priorities"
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
          id="audio"
          title="Audio"
          description="When you record, the audio is saved with the conversation on this device so you can listen back. It isn't uploaded for storage."
        >
          <p id="retention-label" className="text-[14px] font-medium">Delete audio automatically</p>
          <div role="radiogroup" aria-labelledby="retention-label" className="mt-2 inline-flex rounded-full border border-border bg-white/70 p-1">
            {AUDIO_RETENTION.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={settings.audioRetentionDays === d}
                onClick={() => {
                  const ok = saveSettings({ audioRetentionDays: d });
                  if (d) pruneAudio(new Set(conversations.map((c) => c.id)), d);
                  announce(ok);
                }}
                className={`rounded-full px-4 py-1.5 text-[13.5px] transition-colors duration-150 ${
                  settings.audioRetentionDays === d ? "bg-ink text-on-ink" : "text-muted hover:text-ink"
                }`}
              >
                {d ? `After ${d} days` : "Never"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-muted">Transcripts and moments stay. Only the audio is removed.</p>
          <div className="mt-5">
            {!confirmAudio ? (
              <Button variant="danger" onClick={() => setConfirmAudio(true)}>
                Delete all audio
              </Button>
            ) : (
              <div role="alertdialog" aria-labelledby="confirm-audio-title" className="rounded-[12px] border border-warning/30 bg-warning/[0.04] p-4">
                <p id="confirm-audio-title" className="text-[14px] font-medium">Delete the audio for every conversation?</p>
                <p className="mt-1 text-[13px] text-muted">Your transcripts and moments stay. This can&apos;t be undone.</p>
                <div className="mt-3 flex gap-2">
                  <Button
                    autoFocus
                    className="bg-warning hover:bg-warning/90"
                    onClick={async () => {
                      await clearAudio();
                      setConfirmAudio(false);
                      announce(true, "All audio deleted");
                    }}
                  >
                    Delete all audio
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmAudio(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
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
          description="Your conversations and their audio are saved only on this device. Transcripts are sent to AI for analysis and aren't stored there. Deleting removes everything from this device and can't be undone."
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
