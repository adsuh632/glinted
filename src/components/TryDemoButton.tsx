"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { startDemo } from "@/lib/samples";
import { Button } from "@/components/ui";

/** Opens the demo space (sample conversations), leaving your own account as it is. */
export function TryDemoButton({ className, children = "Try the demo" }: { className?: string; children?: ReactNode }) {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      className={className}
      onClick={() => {
        startDemo();
        router.push("/");
      }}
    >
      {children}
    </Button>
  );
}
