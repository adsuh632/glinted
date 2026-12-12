import { getConfig } from "./shared.js";

/**
 * Owns the recording state and relays it to every tab's pill. The microphone itself
 * lives in an offscreen document (service workers can't use getUserMedia).
 *
 * state.kind: idle | starting | listening | processing | saved | error
 */
let state = { kind: "idle" };
let recordingTabId = null;

// Chrome stops idle service workers; pick up where we left off.
chrome.storage.session.get("state").then(async ({ state: saved }) => {
  if (!saved) return;
  const recorderAlive = await chrome.offscreen.hasDocument?.();
  // A recording or analysis can't survive its offscreen page closing.
  state = ["listening", "starting", "processing"].includes(saved.kind) && !recorderAlive ? { kind: "idle" } : saved;
});

async function setState(next) {
  state = next;
  await chrome.storage.session.set({ state });
  chrome.action.setBadgeText({ text: state.kind === "listening" ? "REC" : "" });
  chrome.action.setBadgeBackgroundColor({ color: "#e5483f" });
  broadcast({ type: "state", state });
}

async function broadcast(msg) {
  const tabs = await chrome.tabs.query({});
  for (const t of tabs) {
    if (t.id != null && /^https?:/.test(t.url ?? "")) chrome.tabs.sendMessage(t.id, msg).catch(() => {});
  }
}

async function ensureOffscreen() {
  const has = await chrome.offscreen.hasDocument?.();
  if (has) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "Record the microphone while you have a conversation.",
  });
}

async function closeOffscreen() {
  if (await chrome.offscreen.hasDocument?.()) await chrome.offscreen.closeDocument().catch(() => {});
}

async function start(tabId) {
  if (["starting", "listening", "processing"].includes(state.kind)) return;
  recordingTabId = tabId ?? null;
  await setState({ kind: "starting" });
  await ensureOffscreen();
  chrome.runtime.sendMessage({ target: "offscreen", type: "start" }).catch(() => setState({ kind: "error", error: "failed" }));
}

async function stop() {
  if (state.kind !== "listening" && state.kind !== "starting") return;
  const config = await getConfig();
  await setState({ kind: "processing", stage: "transcribing" });
  chrome.runtime.sendMessage({
    target: "offscreen",
    type: "stop",
    config: { baseUrl: config.baseUrl, priorities: config.priorities, crutchWords: config.crutchWords },
  }).catch(() => setState({ kind: "error", error: "failed" }));
}

async function cancel() {
  chrome.runtime.sendMessage({ target: "offscreen", type: "cancel" }).catch(() => {});
  await setState({ kind: "idle" });
  setTimeout(closeOffscreen, 300);
}

function toggle(tabId) {
  if (state.kind === "listening" || state.kind === "starting") return stop();
  if (state.kind === "processing") return;
  return start(tabId);
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "toggle-recording") toggle(tab?.id);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.target === "offscreen") return; // meant for the offscreen page

  switch (msg?.type) {
    // From pills and the popup
    case "toggle":
      toggle(sender.tab?.id);
      break;
    case "cancel":
      cancel();
      break;
    case "dismiss":
      if (["saved", "error", "empty"].includes(state.kind)) setState({ kind: "idle" });
      break;
    case "getState":
      reply({ state });
      return true;
    case "openGlinted":
      getConfig().then((c) => chrome.tabs.create({ url: `${c.baseUrl}${msg.path ?? "/"}` }));
      break;

    // From the offscreen page
    case "started":
      setState({ kind: "listening", startedAt: Date.now() });
      break;
    case "level": {
      // Only the tab you're looking at needs the live waveform.
      chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([t]) => {
        const id = t?.id ?? recordingTabId;
        if (id != null) chrome.tabs.sendMessage(id, { type: "level", level: msg.level }).catch(() => {});
      });
      break;
    }
    case "stage":
      setState({ kind: "processing", stage: msg.stage, moments: msg.moments });
      break;
    case "micDenied":
      setState({ kind: "error", error: "mic" });
      chrome.tabs.create({ url: chrome.runtime.getURL("permission.html") });
      closeOffscreen();
      break;
    case "failed":
      setState({ kind: "error", error: msg.error });
      closeOffscreen();
      break;
    case "empty":
      setState({ kind: "empty" });
      closeOffscreen();
      break;
    case "done": {
      // Queue it for glinted; the content script hands it over next time glinted is open.
      getConfig().then(async (c) => {
        const pending = [...c.pending, msg.item].slice(-50);
        await chrome.storage.local.set({ pending });
        await setState({ kind: "saved", id: msg.item.id, moments: msg.moments, title: msg.title, analysisError: msg.item.error ?? null });
        closeOffscreen();
      });
      break;
    }
  }
});
