"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { APP_NAME } from "@/lib/brand";
import { saveSettings } from "@/lib/storage";
import type { Priority } from "@/lib/types";
import { MAX_PRIORITIES, PriorityPicker } from "@/components/PriorityPicker";
import { Button, Orb } from "@/components/ui";
import { LockIcon } from "@/components/icons";

export default function OnboardingPage() {
  const router = useRouter();
  const [picked, setPicked] = useState<Priority[]>([]);
  const [error, setError] = useState(false);

  function save() {
    const ok = saveSettings({ onboarded: true, priorities: picked });
    if (!ok) return setError(true);
    router.replace("/");
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[960px] flex-col px-6 py-8 sm:px-10">
      <p className="flex items-center gap-2.5">
        <span aria-hidden className="orb inline-block size-6" />
        <span className="font-display text-[24px] leading-none">{APP_NAME}</span>
      </p>

      <div className="my-auto py-12">
        <Orb size={72} />
        <p className="mt-6 text-[13px] font-medium text-accent">Before you start</p>
        <h1 className="mt-2 font-display text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
          What does good sound like to you?
        </h1>
        <p className="mt-3 max-w-[560px] text-[15px] text-muted">
          There&apos;s no single right way to talk. Pick 1–3 things you care about.{" "}
          {APP_NAME} measures everything, but only flags what you pick. Your first pick sets
          your weekly focus.
        </p>

        <div className="mt-8">
          <PriorityPicker value={picked} onChange={setPicked} />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[13px] text-muted" aria-live="polite">
            {picked.length === 0
              ? `Pick up to ${MAX_PRIORITIES}.`
              : `${picked.length} of ${MAX_PRIORITIES} picked. You can change these anytime in Settings.`}
          </p>
          <Button onClick={save} disabled={picked.length === 0} className="px-6 py-2.5">
            Save and continue
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-[14px] text-warning">
            Couldn&apos;t save on this device. Private browsing can block storage. Try a regular window.
          </p>
        )}
      </div>

      <p className="flex items-center gap-2 text-[13px] text-muted">
        <LockIcon width={14} height={14} />
        Conversations are saved only on this device. Transcripts are sent to the AI for analysis
        and aren&apos;t stored there.
      </p>
    </div>
  );
}
