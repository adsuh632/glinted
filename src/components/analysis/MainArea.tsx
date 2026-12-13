"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useRecorder, type RecState } from "../recorder/RecorderProvider";
import { AnalysisScreen } from "./AnalysisScreen";

const HOLD_MS = 900;
type Processing = Extract<RecState, { kind: "processing" }>;

/**
 * The page, or, while a recording is being analyzed, the analysis screen in its place.
 * When it finishes, every step shows done for a moment and then the recap opens.
 * The page stays mounted underneath so nothing on it is lost.
 */
export function MainArea({ children }: { children: ReactNode }) {
  const { state, dismiss } = useRecorder();
  const router = useRouter();
  // The last progress seen, kept so the finished screen can still show it.
  const [last, setLast] = useState<Processing | null>(null);
  if (state.kind === "processing" && state !== last) setLast(state);
  if (state.kind !== "processing" && state.kind !== "saved" && last) setLast(null);

  const finishing = state.kind === "saved" && !!last;
  const savedId = state.kind === "saved" ? state.id : null;

  useEffect(() => {
    if (!finishing || !savedId) return;
    const t = setTimeout(() => {
      router.push(`/conversations/${savedId}`);
      dismiss();
      setLast(null);
    }, HOLD_MS);
    return () => clearTimeout(t);
  }, [finishing, savedId, router, dismiss]);

  const show = state.kind === "processing" || finishing;
  return (
    <>
      {show && last && <AnalysisScreen stage={last.stage} stories={last.stories} moments={last.moments} complete={finishing} />}
      <div hidden={show}>{children}</div>
    </>
  );
}
