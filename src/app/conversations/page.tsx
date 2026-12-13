"use client";

import { buildSamples } from "@/lib/sample-data";
import { addConversations, useConversations } from "@/lib/storage";
import { Button } from "@/components/ui";
import { MicIcon } from "@/components/icons";
import { useRecorder } from "@/components/recorder/RecorderProvider";

export default function ConversationsIndex() {
  const conversations = useConversations();
  const { start, openPaste, supported } = useRecorder();
  const empty = conversations && conversations.length === 0;
  return (
    <div className="grid min-h-[80dvh] place-items-center px-10 text-center">
      <div className="max-w-sm">
        <span aria-hidden className="mx-auto grid size-16 place-items-center rounded-[20px] bg-accent-tint text-accent"><MicIcon width={26} height={26} /></span>
        {empty ? (
          <>
            <h2 className="mt-6 font-display text-[22px] leading-tight">Record your first conversation</h2>
            <p className="mt-2 text-muted">Your words show up here, split into parts, with the moments to look at.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button onClick={supported === false ? () => openPaste("unsupported") : start}>
                {supported === false ? "Paste a transcript" : "Start recording"}
              </Button>
              <Button variant="secondary" onClick={() => addConversations(buildSamples())}>Try a sample</Button>
            </div>
          </>
        ) : (
          <p className="mt-5 text-muted">Pick a conversation to see your words and the moments to look at.</p>
        )}
      </div>
    </div>
  );
}
