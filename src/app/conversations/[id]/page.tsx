"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { flagTime, rangeAtTime, toSectionRanges } from "@/lib/timeline";
import { preferredApproaches, visibleFlags } from "@/lib/flags";
import { formatDay, formatDuration } from "@/lib/metrics";
import { reanalyze } from "@/lib/pipeline";
import type { Stage } from "@/lib/progress";
import { AiGlyph } from "@/components/AiGlyph";
import { StepDots, stageText } from "@/components/ProgressSteps";
import { useConversations, useSettings } from "@/lib/storage";
import type { AnalysisError } from "@/lib/types";
import { setDrawerOpen } from "@/lib/ui-store";
import { MomentDrawer } from "@/components/recap/MomentDrawer";
import { MomentsRail } from "@/components/recap/MomentsRail";
import { Transcript } from "@/components/recap/Transcript";
import { AudioPlayer, usePlayback } from "@/components/recap/AudioPlayer";
import { FlaggedFor } from "@/components/recap/FlagLegend";
import { GlintScore } from "@/components/recap/GlintScore";
import { useScoreHistory } from "@/lib/use-score";
import { ConversationMenu } from "@/components/conversation/ConversationMenu";
import { Button, ButtonLink, PageHeader, Skeleton } from "@/components/ui";

const ANALYSIS_COPY: Record<AnalysisError, string> = {
  not_configured: "AI analysis isn't set up on this server yet, so there are no moments. Your words are saved.",
  offline: "You were offline, so we couldn't look for moments. Your words are saved.",
  busy: "The AI was busy, so we couldn't look for moments. Your words are saved.",
  failed: "We couldn't find your moments this time. Your words are saved.",
};

/** "es" → "Spanish", in the reader's own language. */
function languageName(tag: string) {
  try {
    return new Intl.DisplayNames([navigator.language || "en"], { type: "language" }).of(tag) ?? tag;
  } catch {
    return tag;
  }
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-[13px] transition-colors duration-150 ${
        on ? "bg-ink text-on-ink" : "bg-black/[0.04] text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export default function RecapPage() {
  const { id } = useParams<{ id: string }>();
  const conversations = useConversations();
  const settings = useSettings();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [retrying, setRetrying] = useState<{ stage: Stage; moments?: number } | null>(null);

  const c = conversations?.find((x) => x.id === id);
  const flags = c && settings ? visibleFlags(c, settings.priorities) : [];
  const drawerFlag = flags.find((f) => f.id === activeId) ?? null;
  const pb = usePlayback(id, !!c?.hasAudio && !c?.isSample);
  const history = useScoreHistory(conversations, settings);

  // Tell the conversations layout to tuck the list away while the drawer is open.
  useEffect(() => {
    setDrawerOpen(!!drawerFlag);
    return () => setDrawerOpen(false);
  }, [drawerFlag]);

  const close = useCallback(() => {
    const id = activeId;
    setActiveId(null);
    // Return focus to the phrase that opened the drawer.
    requestAnimationFrame(() => {
      if (id) document.querySelector<HTMLElement>(`[data-flag="${CSS.escape(id)}"]`)?.focus();
    });
  }, [activeId]);

  if (!conversations || !settings) {
    return (
      <div className="px-10 py-10" aria-busy>
        <Skeleton className="h-9 w-80" />
        <Skeleton className="mt-3 h-4 w-48" />
        <div className="mt-10 flex flex-col gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-14" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!c) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-10 text-center">
        <div>
          <h1 className="text-[20px] font-semibold">This conversation isn&apos;t here</h1>
          <p className="mt-2 text-muted">It may have been deleted, or it was saved in a different browser.</p>
          <ButtonLink href="/conversations" variant="secondary" className="mt-5">
            Back to conversations
          </ButtonLink>
        </div>
      </div>
    );
  }

  const crutchTotal = Object.values(c.metrics.crutchCounts).reduce((a, b) => a + b, 0);
  const conv = c;

  // Opening a moment jumps the audio to it (a second early, so you hear the lead-in).
  // From the transcript or the list it also starts playing; stepping in the drawer doesn't.
  function openFlag(fid: string, play = true) {
    setActiveId(fid);
    const f = flags.find((x) => x.id === fid);
    if (f && pb.status === "ready") pb.seek(Math.max(0, flagTime(conv, f, pb.duration) - 1), play || undefined);
  }

  const playingNow =
    pb.status === "ready" && (pb.playing || pb.time > 0) ? rangeAtTime(c, pb.time, pb.duration) : null;
  const playing = playingNow ? toSectionRanges(c, playingNow) : [];

  async function retry() {
    setRetrying({ stage: "reading" });
    await reanalyze(c!, (stage, moments) => setRetrying({ stage, moments }));
    setRetrying(null);
  }

  return (
    <article className="max-w-[860px] px-5 py-6 md:px-10 md:py-10">
      <Link href="/conversations" className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink md:hidden">
        ← Conversations
      </Link>
      <PageHeader
        title={c.title}
        subtitle={
          <>
            {formatDay(c.createdAt)} · {formatDuration(c.durationSec)} · your words, as you said them
            {c.speakers && c.speakers > 1 ? ` · ${c.speakers} voices heard, only yours analyzed` : ""}
            {c.fromExtension && " · recorded with the extension"}
            {c.language && !c.language.toLowerCase().startsWith("en") && ` · ${languageName(c.language)}`}
            {c.isSample && (
              <span className="ml-2 rounded-full bg-black/[0.05] px-2 py-0.5 text-[12px]">Sample</span>
            )}
          </>
        }
        right={<ConversationMenu conversation={c} viewing className="self-start sm:self-auto" />}
      />
      <AudioPlayer conversation={c} pb={pb} />

      {!c.analysisError && <GlintScore key={c.id} history={history} id={c.id} style={settings.progressStyle} />}

      {c.analysisError && (
        <div
          role="status"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 glass rounded-card border border-white/80 p-4 shadow-[var(--shadow-card)]"
        >
          <p className="text-[14px] text-muted">{ANALYSIS_COPY[c.analysisError]}</p>
          {retrying ? (
            <p className="flex items-center gap-3 text-[13.5px] font-medium">
              <AiGlyph kind="sphere" size={22} thinking />
              {stageText(retrying.stage, retrying.moments)}…
              <StepDots stage={retrying.stage} skipTranscribe />
            </p>
          ) : (
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          )}
        </div>
      )}

      {!c.analysisError && <FlaggedFor priorities={settings.priorities} />}

      {flags.length > 0 && (
        <div className="mt-4 flex gap-2" role="group" aria-label="Show">
          <FilterChip on={!focusMode} onClick={() => setFocusMode(false)}>
            All
          </FilterChip>
          <FilterChip on={focusMode} onClick={() => setFocusMode(true)}>
            {flags.length} moment{flags.length === 1 ? "" : "s"}
          </FilterChip>
        </div>
      )}

      <div className={`mt-8 ${retrying ? "animate-pulse" : ""}`}>
        <Transcript
          sections={c.sections}
          flags={flags}
          activeId={activeId}
          focusMode={focusMode}
          onOpen={openFlag}
          playing={playing}
        />
      </div>

      <p className="mt-8 text-[13px] text-muted">
        {c.metrics.wordCount} words · {c.metrics.wpm} words per minute · {crutchTotal} crutch word
        {crutchTotal === 1 ? "" : "s"}
      </p>

      <div className="mt-6">
        {flags.length > 0 ? (
          <MomentsRail flags={flags} sections={c.sections} activeId={activeId} onOpen={openFlag} />
        ) : (
          !c.analysisError && (
            <p className="glass rounded-card border border-white/80 p-5 text-[14px] text-muted shadow-[var(--shadow-card)]">
              No moments for your priorities in this one. Nice.
            </p>
          )
        )}
      </div>
      {drawerFlag && (
        <MomentDrawer
          conversation={c}
          flags={flags}
          activeId={drawerFlag.id}
          preferred={preferredApproaches(conversations)}
          onSelect={(fid) => openFlag(fid, false)}
          onClose={close}
        />
      )}
    </article>
  );
}
