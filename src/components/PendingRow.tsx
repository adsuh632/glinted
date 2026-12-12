"use client";

import { useRecorder } from "./recorder/RecorderProvider";
import { Skeleton } from "./ui";

/** A placeholder row while a just-finished recording is being analyzed. */
export function PendingRow({ className = "" }: { className?: string }) {
  const { state } = useRecorder();
  if (state.kind !== "processing") return null;
  return (
    <li className={`list-none ${className}`} aria-live="polite">
      <div className="flex items-center justify-between gap-4 py-3">
        <div className="flex-1">
          <Skeleton className="h-4 w-2/3" />
          <p className="mt-2 text-[13px] text-muted">Finding your moments…</p>
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
    </li>
  );
}
