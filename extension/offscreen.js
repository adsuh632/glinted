/**
 * The microphone, off screen. Records audio in segments (each upload stays under the
 * 4.5 MB request limit), reports a live level for the waveform, then sends the audio to
 * Glinted's /api/transcribe (Deepgram) and the words to /api/analyze, passing each
 * progress step back to the background worker.
 */
const SEGMENT_MS = 8 * 60_000;
let session = null;

const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => {});

function pickType() {
  return ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

async function start() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    send(err?.name === "NotFoundError" ? { type: "failed", error: "no-mic" } : { type: "micDenied" });
    return;
  }
  const mimeType = pickType();
  const s = { stream, segments: [], chunks: [], rec: null, timer: null, raf: 0, ctx: null, startedAt: Date.now(), stopped: false };
  session = s;

  const startSegment = () => {
    s.chunks = [];
    s.rec = new MediaRecorder(stream, { mimeType: mimeType || undefined, audioBitsPerSecond: 24_000 });
    s.rec.ondataavailable = (e) => e.data.size && s.chunks.push(e.data);
    s.rec.start(1000);
  };
  s.endSegment = () =>
    new Promise((resolve) => {
      const r = s.rec;
      if (!r || r.state === "inactive") return resolve();
      r.onstop = () => {
        if (s.chunks.length) s.segments.push(new Blob(s.chunks, { type: r.mimeType || "audio/webm" }));
        resolve();
      };
      r.stop();
    });
  startSegment();
  s.timer = setInterval(async () => {
    if (s.stopped) return;
    await s.endSegment();
    if (!s.stopped) startSegment();
  }, SEGMENT_MS);

  // Live level, ~12 times a second.
  s.ctx = new AudioContext();
  const analyser = s.ctx.createAnalyser();
  analyser.fftSize = 512;
  s.ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let smooth = 0;
  s.levelTimer = setInterval(() => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    smooth = smooth * 0.6 + Math.min(1, Math.sqrt(sum / data.length) * 4.5) * 0.4;
    send({ type: "level", level: Math.round(smooth * 100) / 100 });
  }, 80);

  send({ type: "started" });
}

function release(s) {
  s.stopped = true;
  clearInterval(s.timer);
  clearInterval(s.levelTimer);
  s.stream.getTracks().forEach((t) => t.stop());
  s.ctx?.close().catch(() => {});
}

async function transcribe(baseUrl, segments) {
  const parts = [];
  for (const blob of segments) {
    if (blob.size < 1200) continue;
    const res = await fetch(`${baseUrl}/api/transcribe`, {
      method: "POST",
      headers: { "Content-Type": blob.type || "audio/webm" },
      body: blob,
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      throw new Error(j?.error === "not_configured" ? "deepgram" : res.status === 404 ? "unreachable" : "transcribe");
    }
    parts.push(await res.json());
  }
  return {
    transcript: parts.map((p) => p.transcript).filter(Boolean).join(" "),
    speakingSec: parts.reduce((a, p) => a + (p.speakingSec || p.durationSec || 0), 0),
    speakers: parts.length ? Math.max(...parts.map((p) => p.speakers || 1)) : 1,
    // Any language: Deepgram tells us what was spoken.
    language: parts.map((p) => p.language).find(Boolean) ?? null,
  };
}

/** Reads /api/analyze's NDJSON progress stream. Returns the result or an error code. */
async function analyze(baseUrl, transcript, config, language) {
  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({
      transcript: transcript.slice(0, 30000),
      priorities: config.priorities?.length ? config.priorities : ["get-to-the-point"],
      crutchWords: config.crutchWords ?? [],
      ...(language ? { language } : {}),
    }),
  });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => null);
    return { error: j?.error === "not_configured" || j?.error === "busy" ? j.error : "failed" };
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let ev;
      try {
        ev = JSON.parse(line);
      } catch {
        continue;
      }
      if (ev.type === "stage") send({ type: "stage", stage: ev.stage, moments: ev.moments });
      else if (ev.type === "result") return { data: ev.data };
      else if (ev.type === "error") return { error: ev.error === "not_configured" || ev.error === "busy" ? ev.error : "failed" };
    }
    if (done) return { error: "failed" };
  }
}

async function stop(config) {
  const s = session;
  if (!s) return send({ type: "failed", error: "failed" });
  const elapsed = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
  await s.endSegment();
  release(s);
  session = null;

  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  send({ type: "stage", stage: "transcribing" });
  let words;
  try {
    words = await transcribe(baseUrl, s.segments);
  } catch (err) {
    const code = err instanceof TypeError ? "unreachable" : err.message;
    return send({ type: "failed", error: code });
  }
  if (!words.transcript.trim()) return send({ type: "empty" });

  send({ type: "stage", stage: "reading" });
  let result;
  try {
    result = await analyze(baseUrl, words.transcript, config, words.language);
  } catch {
    result = { error: "failed" };
  }
  const item = {
    id: crypto.randomUUID(),
    createdAt: s.startedAt,
    durationSec: words.speakingSec || elapsed,
    transcript: words.transcript,
    speakers: words.speakers,
    language: words.language,
    result: result.data ?? null,
    error: result.error ?? null,
  };
  const moments = result.data ? result.data.flags.filter((f) => config.priorities.includes(f.priority)).length : 0;
  send({ type: "done", item, moments, title: result.data?.title ?? null });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.target !== "offscreen") return;
  if (msg.type === "start") start();
  else if (msg.type === "stop") stop(msg.config);
  else if (msg.type === "cancel" && session) {
    session.rec?.stop();
    release(session);
    session = null;
  }
});
