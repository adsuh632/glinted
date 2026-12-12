// Chrome only shows the microphone prompt on a visible extension page, so the first
// recording opens this tab once to ask.
const status = document.getElementById("status");
document.getElementById("allow").addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    status.textContent = "Done. You can close this tab and record from any site.";
    chrome.runtime.sendMessage({ type: "dismiss" });
    setTimeout(() => window.close(), 1500);
  } catch {
    status.textContent = "The microphone is still blocked. Click the icon in the address bar to allow it, then try again.";
  }
});
