"use client";

import { deleteAudio, getAudio, putAudio } from "./audio-store";
import { saveSettings } from "./storage";

/**
 * Voice enrollment. You record a short sample once; it's kept only in this browser. When a
 * recording is transcribed, the sample is placed at the very start of the audio, so Deepgram
 * labels your voice in it. Whoever speaks in the sample is "you", instead of guessing
 * "whoever talked most". The sample itself is cut from the result.
 */
const ID = "__voice_sample__";
/** Silence between the sample and the recording, so they become separate utterances. */
const GAP_SEC = 1.5;
const RATE = 16_000;
/** Vercel's request limit is 4.5 MB; stay under it. */
const MAX_WAV_BYTES = 4_300_000;
/** With a voice sample, recordings are sent in pieces this long so each WAV fits. */
export const ENROLLED_SEGMENT_MS = 110_000;

export const VOICE_PROMPT =
  "Hi, this is my voice. I'm recording a short sample so Glinted can tell me apart from the people I talk to. I usually talk about my day, my work and the people I spend time with.";

export async function saveVoiceSample(blob: Blob, durationSec: number) {
  const ok = await putAudio({ id: ID, blob, durationSec, createdAt: Date.now() });
  if (ok) saveSettings({ voiceEnrolledAt: Date.now() });
  return ok;
}

export async function removeVoiceSample() {
  await deleteAudio(ID);
  saveSettings({ voiceEnrolledAt: 0 });
}

export async function getVoiceSample() {
  return getAudio(ID);
}

async function decode(blob: Blob, ctx: BaseAudioContext) {
  return ctx.decodeAudioData(await blob.arrayBuffer());
}

/** 16-bit mono PCM WAV. */
function toWav(buf: AudioBuffer): Blob {
  const data = buf.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const str = (o: number, s: string) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  out.setUint32(4, 36 + data.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  str(36, "data");
  out.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) {
    const v = Math.max(-1, Math.min(1, data[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([out], { type: "audio/wav" });
}

/**
 * Your voice sample, a short silence, then the recording, as one WAV. Returns the number of
 * seconds before the recording starts, or null if it can't be built or would be too big.
 */
export async function withVoiceSample(segment: Blob): Promise<{ wav: Blob; sampleSec: number } | null> {
  const sample = await getVoiceSample();
  if (!sample) return null;
  try {
    const ctx = new AudioContext();
    const [a, b] = await Promise.all([decode(sample.blob, ctx), decode(segment, ctx)]);
    void ctx.close();
    const lead = a.duration + GAP_SEC;
    const total = Math.ceil((lead + b.duration) * RATE);
    if (44 + total * 2 > MAX_WAV_BYTES) return null;
    const off = new OfflineAudioContext(1, total, RATE);
    const sa = off.createBufferSource();
    sa.buffer = a;
    sa.connect(off.destination);
    sa.start(0);
    const sb = off.createBufferSource();
    sb.buffer = b;
    sb.connect(off.destination);
    sb.start(lead);
    return { wav: toWav(await off.startRendering()), sampleSec: lead };
  } catch {
    return null;
  }
}
