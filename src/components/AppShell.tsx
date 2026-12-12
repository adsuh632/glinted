"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSettings } from "@/lib/storage";
import { Sidebar } from "./Sidebar";
import { MobileTabBar } from "./MobileTabBar";
import { PasteDialog } from "./recorder/PasteDialog";
import { RecorderProvider } from "./recorder/RecorderProvider";
import { RecordingPill } from "./recorder/RecordingPill";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const settings = useSettings();
  const isOnboarding = pathname.startsWith("/onboarding");

  // First visit: send people to pick their priorities.
  useEffect(() => {
    if (settings && !settings.onboarded && !isOnboarding)
      router.replace("/onboarding");
  }, [settings, isOnboarding, router]);

  if (isOnboarding) return <main className="min-h-dvh">{children}</main>;

  return (
    <RecorderProvider>
      <div className="flex min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <Sidebar />
        <main id="main" className="min-w-0 flex-1 pb-40 md:pb-24">
          {children}
        </main>
        <MobileTabBar />
      <RecordingPill />
        <PasteDialog />
      </div>
    </RecorderProvider>
  );
}
