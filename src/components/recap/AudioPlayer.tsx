"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAudio, onAudioChange } from "@/lib/audio-store";
import type { Conversation } from "@/lib/types";
import { PauseIcon, PlayIcon } from "../icons";

const SPEEDS = [1, 1.25, 1.5] as const;

export function fmtTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type Loaded = { id: string; url: string | null; durationSec: number };

/**
 * Loads a conversation's audio from this device and drives one <audio> element.
 * `status` is "none" when there's nothing to play.
 */
export function usePlayback(id: string, enabled: boolean) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [version, setVersion] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const fixing = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [elDuration, setElDuration] = useState(0);
  const [rate, setRateState] = useState<number>(1);

  // Re-check when audio is deleted elsewhere (Settings, auto-delete).
  useEffect(() => onAudioChange(() => setVersion((v) => v + 1)), []);

  useEffect(() => {
    if (!enabled || !id) return;
    let url: string | null = null;
    let live = true;
    getAudio(id).then((rec) => {
      if (!live) return;
      url = rec ? URL.createObjectURL(rec.blob) : null;
      setLoaded({ id, url, durationSec: rec?.durationSec ?? 0 });
      setTime(0);
      setPlaying(false);
      setElDuration(0);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, enabled, version]);

  const current = enabled && loaded?.id === id ? loaded : null;
  const status: "loading" | "ready" | "none" = !enabled ? "none" : !current ? "loading" : current.url ? "ready" : "none";
  const duration = elDuration || current?.durationSec || 0;

  const seek = useCallback((t: number, play?: boolean) => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = Math.max(0, t);
    setTime(a.currentTime);
    if (play) a.play().catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  }, []);

  const cycleRate = useCallback(() => {
    setRateState((r) => {
      const next = SPEEDS[(SPEEDS.indexOf(r as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];
      if (audio.current) audio.current.playbackRate = next;
      return next;
    });
  }, []);

  const element =
    status === "ready" && current?.url ? (
      <audio
        ref={audio}
        src={current.url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          a.playbackRate = rate;
          // Recordings from MediaRecorder often don't say how long they are. Seeking far
          // ahead makes the browser work it out, then we come back to the start.
          if (!Number.isFinite(a.duration)) {
            fixing.current = true;
            a.currentTime = 1e7;
          } else setElDuration(a.duration);
        }}
        onDurationChange={(e) => {
          const a = e.currentTarget;
          if (!Number.isFinite(a.duration)) return;
          setElDuration(a.duration);
          if (fixing.current) {
            fixing.current = false;
            a.currentTime = 0;
          }
        }}
        onTimeUpdate={(e) => !fixing.current && setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
    ) : null;

  return { status, element, playing, time, duration, rate, seek, toggle, cycleRate };
}

export type Playback = ReturnType<typeof usePlayback>;

function unavailableCopy(c: Conversation, status: Playback["status"]) {
  if (c.isSample) return "Audio isn't available for sample conversations.";
  if (c.fromExtension) return "Recorded with the Chrome extension, so there's no audio to play here.";
  if (c.hasAudio && status === "none") return "This conversation's audio was deleted from this device.";
  return "There's no audio for this one. Audio is saved when you record in glinted.";
}

/** Play/pause, a scrubber, elapsed and total time, and speed. Sits under the title. */
export function AudioPlayer({ conversation, pb }: { conversation: Conversation; pb: Playback }) {
  if (pb.status === "loading") return <div aria-hidden className="mt-5 h-[52px] animate-pulse rounded-full bg-black/[0.04]" />;
  if (pb.status === "none") {
    return (
      <p className="mt-5 flex items-center gap-2 rounded-full bg-black/[0.035] px-4 py-2.5 text-[13.5px] text-muted">
        <PlayIcon width={14} height={14} className="opacity-50" />
        {unavailableCopy(conversation, pb.status)}
      </p>
    );
  }
  const dur = Math.max(pb.duration, pb.time);
  return (
    <div
      role="group"
      aria-label="Recording"
      className="glass mt-5 flex items-center gap-3 rounded-full border border-white/80 py-2 pl-2 pr-3 shadow-[var(--shadow-card)] sm:pr-4"
    >
      {pb.element}
      <button
        type="button"
        onClick={pb.toggle}
        aria-label={pb.playing ? "Pause" : "Play"}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-on-ink transition-transform duration-150 hover:scale-105"
      >
        {pb.playing ? <PauseIcon width={15} height={15} /> : <PlayIcon width={15} height={15} className="translate-x-px" />}
      </button>
      <span className="w-9 shrink-0 text-right text-[12.5px] tabular-nums text-muted">{fmtTime(pb.time)}</span>
      <input
        type="range"
        min={0}
        max={dur || 1}
        step={0.1}
        value={Math.min(pb.time, dur || 1)}
        onChange={(e) => pb.seek(Number(e.target.value))}
        aria-label="Position"
        aria-valuetext={`${fmtTime(pb.time)} of ${fmtTime(dur)}`}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--color-accent)]"
      />
      <span className="w-9 shrink-0 text-[12.5px] tabular-nums text-muted">{fmtTime(dur)}</span>
      <button
        type="button"
        onClick={pb.cycleRate}
        aria-label={`Playback speed ${pb.rate}×. Change speed`}
        className="w-[52px] shrink-0 rounded-full bg-black/[0.05] py-1 text-center text-[12.5px] font-semibold tabular-nums hover:bg-black/[0.08]"
      >
        {pb.rate}×
      </button>
    </div>
  );
}
