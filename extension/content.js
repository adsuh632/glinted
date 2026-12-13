/**
 * Runs on every website.
 * - On Glinted itself: hands finished recordings over to the app, and picks up your
 *   priorities and Glinted's address. No pill here; Glinted has its own.
 * - Everywhere else: a small pill at the bottom of the page, like Wispr Flow's.
 *   Hover to expand, click (or Alt+Shift+G) to record, click again to stop.
 */
(() => {
  if (window.top !== window || window.__glintedPill) return;
  window.__glintedPill = true;

  const alive = () => {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  };
  const send = (msg) => {
    if (!alive()) return Promise.resolve(null);
    return chrome.runtime.sendMessage(msg).catch(() => null);
  };

  const isGlinted = !!document.querySelector('meta[name="glinted-app"]');

  // ---------------------------------------------------------------- Glinted handoff
  if (isGlinted) {
    const syncSettings = () => {
      try {
        const s = JSON.parse(localStorage.getItem("glinted.settings.v1") || "{}");
        const patch = { baseUrl: location.origin };
        if (Array.isArray(s.priorities) && s.priorities.length) patch.priorities = s.priorities;
        if (Array.isArray(s.crutchWords)) patch.crutchWords = s.crutchWords;
        chrome.storage.local.set(patch);
      } catch {
        /* ignore */
      }
    };
    const handOver = async () => {
      if (!alive()) return;
      const { pending = [] } = await chrome.storage.local.get("pending");
      if (!pending.length) return;
      try {
        const inbox = JSON.parse(localStorage.getItem("glinted.inbox.v1") || "[]");
        const ids = new Set(inbox.map((x) => x.id));
        localStorage.setItem("glinted.inbox.v1", JSON.stringify([...inbox, ...pending.filter((p) => !ids.has(p.id))]));
        window.dispatchEvent(new Event("glinted-inbox"));
        await chrome.storage.local.set({ pending: [] });
      } catch {
        /* storage full or blocked: keep them in the extension and try next time */
      }
    };
    syncSettings();
    handOver();
    window.addEventListener("storage", (e) => e.key === "glinted.settings.v1" && syncSettings());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        syncSettings();
        handOver();
      }
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.pending?.newValue?.length) handOver();
    });
    return;
  }

  // ---------------------------------------------------------------- the pill
  const host = document.createElement("div");
  host.id = "glinted-pill-host";
  host.style.cssText = "all: initial; position: fixed; left: 0; right: 0; bottom: 14px; z-index: 2147483646; display: flex; justify-content: center; pointer-events: none;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  @property --a { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
  .pill {
    pointer-events: auto; position: relative; isolation: isolate; display: flex; align-items: center; gap: 10px;
    height: 10px; width: 54px; padding: 0; border-radius: 999px; background: #15151b; color: #fff;
    font-size: 13.5px; line-height: 1; white-space: nowrap; overflow: hidden; cursor: pointer; border: 0;
    box-shadow: 0 6px 20px -6px rgb(111 124 255 / 0.55), 0 3px 10px -4px rgb(255 142 196 / 0.4);
    transition: width 220ms cubic-bezier(.2,0,0,1), height 220ms cubic-bezier(.2,0,0,1), padding 220ms, opacity 200ms;
    opacity: 0.9;
  }
  .pill::before {
    content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; padding: 1.5px;
    background: conic-gradient(from var(--a), #6f7cff, #b89bff, #ff8ec4, #ffc09a, #5cc2ff, #6f7cff);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    animation: spin 6s linear infinite;
  }
  .pill.fast::before { animation-duration: 1.6s; }
  @keyframes spin { to { --a: 360deg; } }
  .pill > * { opacity: 0; transition: opacity 150ms; }
  .pill.open { height: 40px; padding: 0 14px 0 6px; opacity: 1; }
  .pill.open > * { opacity: 1; }
  .idle.open { width: 206px; }
  .orb { width: 28px; height: 28px; flex: none; border-radius: 50%;
    background: radial-gradient(circle at 30% 28%, rgb(255 255 255 / .95), transparent 32%), radial-gradient(circle at 70% 75%, #ffc8e4, transparent 55%),
      radial-gradient(circle at 25% 80%, #bfe6ff, transparent 55%), linear-gradient(135deg, #a9b8ff, #d6bcff);
    transition: transform 80ms; }
  .think { animation: rot 2.4s linear infinite; }
  @keyframes rot { to { transform: rotate(360deg); } }
  kbd { font: 500 11px/1 inherit; padding: 4px 6px; border-radius: 6px; background: rgb(255 255 255 / .14); color: rgb(255 255 255 / .8); }
  .btn { all: unset; display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: 50%; background: rgb(255 255 255 / .1); cursor: pointer; }
  .btn:hover { background: rgb(255 255 255 / .2); }
  .btn:focus-visible, .pill:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .sq { width: 9px; height: 9px; border-radius: 2px; background: #fff; }
  .bars { display: flex; align-items: center; gap: 3px; height: 18px; }
  .bars i { display: block; width: 3px; height: 4px; border-radius: 3px; transition: height 80ms; }
  .time { font-variant-numeric: tabular-nums; color: rgb(255 255 255 / .75); font-size: 12.5px; }
  .grow { flex: 1; }
  .dots { display: flex; gap: 3px; margin-top: 5px; }
  .dots i { display: block; height: 5px; width: 5px; border-radius: 5px; background: rgb(255 255 255 / .22); transition: width 300ms; }
  .dots i.done { background: rgb(255 255 255 / .85); }
  .dots i.now { width: 14px; background: linear-gradient(90deg, #6f7cff, #ff8ec4); }
  .col { display: flex; flex-direction: column; }
  .muted { color: rgb(255 255 255 / .7); }
  a.open-link { color: #fff; font-weight: 600; text-decoration: none; padding: 6px 10px; border-radius: 999px; }
  a.open-link:hover { background: rgb(255 255 255 / .12); }
  .check { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, #6f7cff, #ff8ec4); flex: none; }
  .msg { white-space: normal; line-height: 1.35; font-size: 13px; max-width: 320px; padding: 8px 0; }
</style>
<div class="pill idle" part="pill" role="button" tabindex="0" aria-label="Glinted: start recording"></div>
<p role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></p>`;
  const pill = root.querySelector(".pill");
  const live = root.querySelector("[role=status]");

  const STAGES = ["transcribing", "reading", "sections", "moments", "versions", "finishing"];
  const LABEL = {
    transcribing: "Transcribing your words",
    reading: "Reading what you said",
    sections: "Splitting it into parts",
    moments: "Finding moments",
    versions: "Writing better versions",
    finishing: "Wrapping up",
  };
  const ERRORS = {
    mic: "Allow the microphone in the tab that just opened, then try again.",
    "no-mic": "No microphone found. Plug one in and try again.",
    deepgram: "Recording here needs transcription: add DEEPGRAM_API_KEY to Glinted's .env.local.",
    unreachable: "Can't reach glinted. Open it once (or set its address in the extension) and try again.",
    transcribe: "Transcription didn't come back. Try again in a moment.",
    failed: "Something went wrong. Try again.",
  };
  const WEIGHTS = [0.35, 0.65, 1, 0.55, 0.9, 0.45, 0.8, 0.4, 0.6];
  const COLORS = ["#8E9BFF", "#A99BFF", "#C39BFF", "#E59BF0", "#FF9DCB", "#FFB3B0", "#FFC9A0", "#9FD4FF", "#7FC4FF"];

  let state = { kind: "idle" };
  let hovering = false;
  let clock = null;
  let autoHide = null;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fmt = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  function render() {
    clearInterval(clock);
    clearTimeout(autoHide);
    const k = state.kind;
    pill.className = "pill";
    pill.style.width = "";
    pill.setAttribute("role", "button");

    if (k === "idle") {
      pill.classList.add("idle");
      if (hovering) pill.classList.add("open");
      pill.setAttribute("aria-label", "Glinted: start recording (Alt+Shift+G)");
      pill.innerHTML = `<span class="orb"></span><span>Record</span><kbd>⌥⇧G</kbd><span class="grow"></span>
        <button class="btn" data-act="hide" aria-label="Hide on this site" title="Hide on this site">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
      live.textContent = "";
      return;
    }

    pill.classList.add("open");
    if (k === "starting") {
      pill.classList.add("fast");
      pill.style.width = "70px";
      pill.innerHTML = `<span class="muted" style="margin:auto;letter-spacing:3px">•••</span>`;
      live.textContent = "Starting the microphone";
    } else if (k === "listening") {
      pill.classList.add("fast");
      pill.style.width = "232px";
      pill.setAttribute("aria-label", "Recording. Click to stop and save.");
      pill.innerHTML = `<button class="btn" data-act="cancel" aria-label="Cancel recording"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        <span class="orb" data-orb></span><span class="bars">${WEIGHTS.map((_, i) => `<i style="background:${COLORS[i]}"></i>`).join("")}</span>
        <span class="time" data-time>0:00</span><span class="grow"></span>
        <button class="btn" data-act="stop" aria-label="Stop and save"><span class="sq"></span></button>`;
      const t = root.querySelector("[data-time]");
      const tick = () => (t.textContent = fmt(Date.now() - (state.startedAt || Date.now())));
      tick();
      clock = setInterval(tick, 500);
      live.textContent = "Recording";
    } else if (k === "processing") {
      pill.classList.add("fast");
      pill.style.width = "300px";
      const at = STAGES.indexOf(state.stage);
      const text = (state.stage === "moments" || state.stage === "versions") && state.moments
        ? `${LABEL[state.stage]} · ${state.moments} so far`
        : LABEL[state.stage] || "Working";
      pill.style.height = "46px";
      pill.innerHTML = `<span class="orb think"></span><span class="col"><span>${esc(text)}</span>
        <span class="dots">${STAGES.map((s, i) => `<i class="${i < at ? "done" : i === at ? "now" : ""}"></i>`).join("")}</span></span>`;
      live.textContent = text;
    } else if (k === "saved") {
      pill.style.width = "330px";
      const what = state.analysisError
        ? `<span class="muted">moments unavailable</span>`
        : `${state.moments} moment${state.moments === 1 ? "" : "s"}`;
      pill.innerHTML = `<span class="check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>
        <span class="grow">Saved · ${what}</span>
        <a class="open-link" href="#" data-act="open">Open in Glinted</a>`;
      live.textContent = "Saved to Glinted";
      if (!hovering) autoHide = setTimeout(() => send({ type: "dismiss" }), 7000);
    } else if (k === "empty") {
      pill.style.width = "200px";
      pill.innerHTML = `<span style="margin:auto">Didn't catch anything</span>`;
      autoHide = setTimeout(() => send({ type: "dismiss" }), 3000);
    } else if (k === "error") {
      pill.style.width = "400px";
      pill.style.height = "auto";
      pill.style.borderRadius = "16px";
      pill.innerHTML = `<span class="msg grow">${esc(ERRORS[state.error] || ERRORS.failed)}</span>
        <button class="btn" data-act="dismiss" aria-label="Dismiss"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
      live.textContent = ERRORS[state.error] || ERRORS.failed;
    }
    pill.style.paddingLeft = k === "error" ? "16px" : "";
    if (k !== "error") pill.style.borderRadius = "";
    if (k !== "processing") pill.style.height = k === "error" ? "auto" : "";
  }

  pill.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    e.preventDefault();
    e.stopPropagation();
    if (act === "hide") return hideHere();
    if (act === "cancel") return send({ type: "cancel" });
    if (act === "dismiss") return send({ type: "dismiss" });
    if (act === "open") {
      send({ type: "openGlinted", path: `/conversations/${state.id}` });
      return send({ type: "dismiss" });
    }
    if (act === "stop" || state.kind === "idle" || state.kind === "listening") send({ type: "toggle" });
  });
  pill.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === pill) {
      e.preventDefault();
      send({ type: "toggle" });
    }
  });
  pill.addEventListener("mouseenter", () => {
    hovering = true;
    if (state.kind === "idle") pill.classList.add("open");
    clearTimeout(autoHide);
  });
  pill.addEventListener("mouseleave", () => {
    hovering = false;
    if (state.kind === "idle") pill.classList.remove("open");
    if (state.kind === "saved") autoHide = setTimeout(() => send({ type: "dismiss" }), 4000);
  });
  pill.addEventListener("focus", () => state.kind === "idle" && pill.classList.add("open"));
  pill.addEventListener("blur", () => state.kind === "idle" && !hovering && pill.classList.remove("open"));

  function onLevel(level) {
    if (state.kind !== "listening") return;
    const orb = root.querySelector("[data-orb]");
    if (orb) orb.style.transform = `scale(${0.85 + Math.min(1, level * 1.4) * 0.35})`;
    const t = Date.now() / 90;
    root.querySelectorAll(".bars i").forEach((el, i) => {
      const wobble = 0.75 + 0.25 * Math.sin(t / 5 + i * 1.7);
      el.style.height = `${4 + 14 * Math.min(1, level * WEIGHTS[i] * wobble * 1.6)}px`;
    });
  }

  async function hideHere() {
    const { hiddenSites = [] } = await chrome.storage.local.get("hiddenSites");
    await chrome.storage.local.set({ hiddenSites: [...new Set([...hiddenSites, location.hostname])] });
  }

  async function mountIfAllowed() {
    if (!alive()) return;
    const { hiddenSites = [] } = await chrome.storage.local.get("hiddenSites");
    const hidden = hiddenSites.includes(location.hostname);
    // While recording or processing, show it everywhere so you can always stop.
    const busy = !["idle"].includes(state.kind);
    if (hidden && !busy) host.remove();
    else if (!host.isConnected) document.documentElement.appendChild(host);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "state") {
      state = msg.state;
      mountIfAllowed();
      render();
    } else if (msg?.type === "level") onLevel(msg.level);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.hiddenSites) mountIfAllowed();
  });

  send({ type: "getState" }).then((r) => {
    if (r?.state) state = r.state;
    render();
    mountIfAllowed();
  });
})();
