# glinted Chrome extension

Record a conversation from any website, the way Wispr Flow works: a small pill sits at
the bottom of every page. Hover to expand it, click it (or press **Alt+Shift+G**) to start,
and click again to stop. glinted transcribes and analyzes it right away, and shows each step
in the pill. The conversation is added to glinted the next time you open glinted in that browser.

## Install (unpacked)

1. Run glinted (`npm run dev`, or your deployed URL) with `ANTHROPIC_API_KEY` and
   `DEEPGRAM_API_KEY` set. The extension needs Deepgram, since the browser's built-in speech
   recognition doesn't work in an extension.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**
   and choose this `extension/` folder.
3. Open glinted once. The extension picks up its address and your priorities from there.
   (Or set the address in the extension's popup.)
4. The first time you record, a tab opens asking for the microphone. Allow it once.

## How it works

| File | What it does |
| --- | --- |
| `content.js` | Draws the pill (in a shadow root, so sites can't restyle it). On glinted's own pages it hands finished recordings to the app instead. |
| `background.js` | Holds the recording state, handles the shortcut, and keeps every tab's pill in sync. |
| `offscreen.js` | Records the mic (service workers can't), then calls glinted's `/api/transcribe` and `/api/analyze`. |
| `popup.html` | Start/stop, hide the pill on a site, glinted's address, recordings waiting. |
| `permission.html` | Asks for the microphone once. |

- Nothing is stored on a server. Audio and words go to glinted's API routes for transcription
  and analysis only. Finished recordings wait in `chrome.storage.local` until glinted is
  opened, then move into glinted's own storage.
- Only your voice is analyzed: Deepgram labels speakers, and glinted keeps the one who talks most.
- Hide the pill on a site with its × (or from the popup). While recording, it shows everywhere
  so you can always stop.
- Change the shortcut at `chrome://extensions/shortcuts`.
