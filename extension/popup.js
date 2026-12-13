import { getConfig, STAGE_LABEL } from "./shared.js";

const $ = (id) => document.getElementById(id);
const config = await getConfig();
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = (() => {
  try {
    return new URL(tab?.url ?? "").hostname;
  } catch {
    return "";
  }
})();

function showState(state) {
  const k = state?.kind ?? "idle";
  const text = {
    idle: "Ready.",
    starting: "Starting the microphone…",
    listening: "Recording…",
    processing: `${STAGE_LABEL[state?.stage] ?? "Working"}…`,
    saved: "Saved. It'll show up in glinted.",
    empty: "Didn't catch anything.",
    error: "Something went wrong. Check the pill on the page.",
  }[k];
  $("status").textContent = text;
  $("toggle").textContent = k === "listening" || k === "starting" ? "Stop and save" : "Start recording";
  $("toggle").disabled = k === "processing";
}

const { state } = (await chrome.runtime.sendMessage({ type: "getState" })) ?? {};
showState(state);
chrome.runtime.onMessage.addListener((m) => m?.type === "state" && showState(m.state));

$("toggle").addEventListener("click", () => chrome.runtime.sendMessage({ type: "toggle" }));
$("shortcuts").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});

const n = config.pending.length;
if (n) {
  $("pending-card").hidden = false;
  $("pending").textContent = `${n} recording${n === 1 ? "" : "s"} waiting. Open Glinted to add ${n === 1 ? "it" : "them"}.`;
}
$("open").addEventListener("click", () => chrome.runtime.sendMessage({ type: "openGlinted", path: "/" }));

$("base").value = config.baseUrl;
$("base").addEventListener("change", (e) => {
  const v = e.target.value.trim().replace(/\/+$/, "");
  if (/^https?:\/\//.test(v)) chrome.storage.local.set({ baseUrl: v });
});

function siteButton(hidden) {
  $("site-label").textContent = host ? `Pill on ${host}` : "Pill on this site";
  $("site").textContent = hidden ? "Show" : "Hide";
  $("site").disabled = !host;
}
siteButton(config.hiddenSites.includes(host));
$("site").addEventListener("click", async () => {
  const { hiddenSites = [] } = await chrome.storage.local.get("hiddenSites");
  const hidden = hiddenSites.includes(host);
  const next = hidden ? hiddenSites.filter((h) => h !== host) : [...hiddenSites, host];
  await chrome.storage.local.set({ hiddenSites: next });
  siteButton(!hidden);
});
