"use client";

import { useState } from "react";
import { suggestFocus, SNOOZE_MS } from "@/lib/focus";
import { PRIORITY_INFO } from "@/lib/priorities";
import type { Score } from "@/lib/score";
import { saveSettings } from "@/lib/storage";
import type { Priority, Settings } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { MAX_PRIORITIES } from "./PriorityPicker";
import { Button, Card, Orb } from "./ui";
import { ChangeHighlight } from "./ChangeHighlight";

/** Swap in the suggested priority and log it for the Speaking profile timeline. */
function takeSuggestion(settings: Settings, to: Priority, replace?: Priority) {
  const at = Date.now();
  saveSettings({
    priorities: replace ? settings.priorities.map((p) => (p === replace ? to : p)) : [...settings.priorities, to],
    focusHistory: [...settings.focusHistory, { at, to, ...(replace ? { replaced: replace } : {}) }],
    // Give the new focus a week before suggesting anything else.
    focusSnoozeUntil: at + SNOOZE_MS,
  });
}

/** "Not now": hide suggestions for 7 days. */
function snoozeSuggestion() {
  saveSettings({ focusSnoozeUntil: Date.now() + SNOOZE_MS });
}

/**
 * "Want to work on Picture next?" Shown at the top of Home and Insights when one part of your
 * score has been strong for 4 of your last 5 conversations. Try it swaps the suggestion in
 * (asking which to replace when you already have 3); Not now hides it for a week.
 */
export function FocusCard({ history, settings }: { history: Score[]; settings: Settings }) {
  const now = useNow();
  const [replacing, setReplacing] = useState(false);
  const s = suggestFocus(history, settings, now);
  if (!s) return null;

  function accept(replace?: Priority) {
    takeSuggestion(settings, s!.next, replace);
    setReplacing(false);
  }

  const full = settings.priorities.length >= MAX_PRIORITIES;

  return (
    <ChangeHighlight label="New: focus suggestion">
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center" role="region" aria-label="Focus suggestion">
        <Orb size={44} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium leading-snug">{s.message}</p>
          <p className="mt-1 text-[13px] text-muted">
            Try <span className="font-medium text-ink">{PRIORITY_INFO[s.next].label}</span>: {PRIORITY_INFO[s.next].description}
          </p>
          {replacing && (
            <div className="fade-in mt-3">
              <p className="text-[13px] font-medium" id="replace-q">
                You already have {MAX_PRIORITIES} priorities. Which one should {PRIORITY_INFO[s.next].label} replace?
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="replace-q">
                {settings.priorities.map((p) => (
                  <Button key={p} variant="secondary" onClick={() => accept(p)}>
                    {PRIORITY_INFO[p].label}
                  </Button>
                ))}
                <button type="button" onClick={() => setReplacing(false)} className="px-2 text-[13px] text-muted hover:text-ink">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
        {!replacing && (
          <div className="flex shrink-0 gap-2">
            <Button onClick={() => (full ? setReplacing(true) : accept())}>Try it</Button>
            <Button variant="secondary" onClick={snoozeSuggestion}>
              Not now
            </Button>
          </div>
        )}
      </Card>
    </ChangeHighlight>
  );
}
