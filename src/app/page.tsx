"use client";

import Link from "next/link";
import { visibleFlags, momentsLabel } from "@/lib/flags";
import { formatDay, formatDuration } from "@/lib/metrics";
import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations, useSettings } from "@/lib/storage";
import { Button, Card, Chip, PageBody, PageHeader, Skeleton } from "@/components/ui";
import { MicIcon } from "@/components/icons";
import { useRecorder } from "@/components/recorder/RecorderProvider";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const settings = useSettings();
  const conversations = useConversations();
  const { start, openPaste, supported } = useRecorder();

  if (!settings || !conversations) {
    return (
      <PageBody>
        <Skeleton className="h-9 w-56" />
        <div className="mt-8 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </PageBody>
    );
  }

  if (conversations.length === 0) {
    return (
      <PageBody>
        <PageHeader title={greeting()} subtitle="Nothing recorded yet." />
        <Card className="mt-8 flex flex-col items-center px-8 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-accent-tint text-accent">
            <MicIcon />
          </span>
          <h2 className="mt-5 text-[20px] font-semibold">Record your first conversation</h2>
          <p className="mt-2 max-w-sm text-muted">
            Click the pill at the bottom of the screen, or hold Space, and talk like you normally
            would. Or look around with a sample first.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={start}>{supported === false ? "Paste a transcript" : "Start recording"}</Button>
            <Button variant="secondary" onClick={() => addConversations(buildSamples())}>
              Try a sample
            </Button>
          </div>
          {supported !== false && (
            <button
              type="button"
              onClick={() => openPaste()}
              className="mt-4 text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Or paste a transcript
            </button>
          )}
        </Card>
      </PageBody>
    );
  }

  return (
    <PageBody>
      <PageHeader
        title={greeting()}
        subtitle={`${conversations.length} conversations saved.`}
        right={
          <Button variant="secondary" onClick={() => openPaste()}>
            Paste a transcript
          </Button>
        }
      />
      <Card className="mt-8">
        <h2 className="text-[16px] font-semibold">Recent conversations</h2>
        <ul className="mt-2 divide-y divide-border">
          {conversations.slice(0, 5).map((c) => (
            <li key={c.id}>
              <Link href={`/conversations/${c.id}`} className="flex items-center justify-between gap-4 py-3">
                <span>
                  <span className="block font-medium">{c.title}</span>
                  <span className="text-[13px] text-muted">
                    {formatDay(c.createdAt)} · {formatDuration(c.durationSec)}
                    {c.isSample && " · Sample"}
                  </span>
                </span>
                <Chip>{momentsLabel(visibleFlags(c, settings.priorities).length)}</Chip>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </PageBody>
  );
}
