"use client";

import { useRouter } from "next/navigation";
import { dismissTrash, UNDO_MS, undoTrash, useTrash } from "@/lib/trash";
import { CloseIcon } from "../icons";

/**
 * "Deleted … · Undo", for 5 seconds after a delete. On desktop it sits bottom-left, above
 * the recording pill's row and clear of the chat button; on phones, at the top.
 */
export function UndoToast() {
  const pending = useTrash();
  const router = useRouter();
  if (!pending) return null;
  return (
    <div
      role="status"
      className="fade-in fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-[400px] items-center gap-3 overflow-hidden rounded-[14px] bg-ink py-2.5 pl-4 pr-2 text-[14px] text-on-ink shadow-drawer md:inset-x-auto md:bottom-[88px] md:left-[100px] md:top-auto md:mx-0 md:w-[360px]"
    >
      <span className="min-w-0 flex-1 truncate">Deleted “{pending.conversation.title}”</span>
      <button
        type="button"
        onClick={() => {
          const to = undoTrash();
          if (to) router.push(to);
        }}
        className="rounded-full px-3 py-1 font-semibold underline-offset-4 hover:underline"
      >
        Undo
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={dismissTrash}
        className="grid size-7 place-items-center rounded-full opacity-70 hover:opacity-100"
      >
        <CloseIcon width={14} height={14} />
      </button>
      {/* time left to undo */}
      <span
        key={pending.at}
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-current opacity-40"
        style={{ animation: `undo-countdown ${UNDO_MS}ms linear forwards` }}
      />
    </div>
  );
}
