"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { neighborAfterDelete, trashConversation } from "@/lib/trash";
import type { Conversation } from "@/lib/types";
import { useDismiss } from "@/lib/use-dismiss";
import { ConfirmDialog } from "../ConfirmDialog";
import { MoreIcon, TrashIcon } from "../icons";

/**
 * The ⋯ menu on a conversation (in a list row or its header). Delete asks first, then
 * removes it with a 5-second Undo. If you were looking at it, you move on to the next one.
 */
export function ConversationMenu({
  conversation,
  viewing,
  className = "",
  openTo = "below",
}: {
  conversation: Conversation;
  /** You're on this conversation's page, so deleting it should move you along. */
  viewing: boolean;
  className?: string;
  /** "left" keeps the menu inside a narrow list instead of spilling over the next row. */
  openTo?: "below" | "left";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const item = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, [wrap]);

  useEffect(() => {
    if (open) item.current?.focus();
  }, [open]);

  function remove() {
    setConfirm(false);
    const next = viewing ? neighborAfterDelete(conversation.id) : null;
    trashConversation(conversation, viewing ? `/conversations/${conversation.id}` : undefined);
    if (viewing) router.replace(next ? `/conversations/${next.id}` : "/conversations");
  }

  return (
    <div ref={wrap} className={`${/\babsolute\b/.test(className) ? "" : "relative "}${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-label={`More actions for “${conversation.title}”`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="grid size-8 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-black/[0.06] hover:text-ink aria-expanded:bg-black/[0.06] aria-expanded:text-ink"
      >
        <MoreIcon width={18} height={18} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Conversation actions"
          className={`fade-in absolute z-40 min-w-[160px] ${openTo === "left" ? "right-full top-0 mr-1" : "right-0 top-full mt-1"} rounded-[14px] border border-border bg-card p-1 shadow-drawer`}
          onKeyDown={(e) => {
            if (e.key === "Escape") trigger.current?.focus();
            if (e.key === "Tab") close();
          }}
        >
          <button
            ref={item}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirm(true);
            }}
            className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[14px] font-medium text-warning hover:bg-warning/[0.07] focus-visible:bg-warning/[0.07]"
          >
            <TrashIcon width={16} height={16} />
            Delete
          </button>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        title="Delete this conversation?"
        body="This removes its transcript and audio from this device."
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => {
          setConfirm(false);
          trigger.current?.focus();
        }}
      />
    </div>
  );
}
