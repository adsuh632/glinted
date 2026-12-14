"use client";

import { useRouter } from "next/navigation";
import { openOwnAccount } from "@/lib/samples";
import { Button } from "@/components/ui";

/** Shown across the top of every page in the demo, with a way into your own account. */
export function DemoBanner() {
  const router = useRouter();
  return (
    <div
      role="region"
      aria-label="Demo"
      className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-accent/30 bg-accent-tint px-4 py-2.5 md:mx-8"
    >
      <p className="text-[13.5px]">
        <span className="font-semibold">You&apos;re exploring the demo.</span>{" "}
        <span className="text-muted">These are sample conversations. Nothing here touches your own account.</span>
      </p>
      <Button className="px-4 py-1.5 text-[13px]" onClick={() => openOwnAccount(router.push)}>
        Start my own
      </Button>
    </div>
  );
}
