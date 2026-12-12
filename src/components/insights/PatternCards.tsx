"use client";

import { useConversations } from "@/lib/storage";
import { Card, Label } from "../ui";

/** Step 6 version: the most recent conversation's pattern. The pattern engine replaces this in step 7. */
export function PatternCards({ compact = false }: { compact?: boolean }) {
  const conversations = useConversations();
  const latest = conversations?.find((c) => c.pattern);
  if (!latest) return null;
  return (
    <Card className={compact ? "p-5" : "p-6"}>
      <Label>Pattern this week</Label>
      <p className="mt-1.5 text-[18px] font-semibold leading-snug">{latest.pattern}</p>
      <p className="mt-2 text-[13px] text-muted">From “{latest.title}”</p>
    </Card>
  );
}
