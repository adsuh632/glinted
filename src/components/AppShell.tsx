"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSettings } from "@/lib/storage";
import { applyTheme } from "@/lib/theme";
import { importInbox } from "@/lib/inbox";
import { pruneAudio } from "@/lib/audio-store";
import { getConversations, useConversations } from "@/lib/storage";
import { syncSamples } from "@/lib/samples";
import { ChatWidget } from "./chat/ChatWidget";
import { UndoToast } from "./conversation/UndoToast";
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
  // Pages that stand alone, without the sidebar, pill or chat.
  const isStandalone = isOnboarding || pathname.startsWith("/welcome");

  // First visit: show the welcome page, which leads into picking priorities.
  useEffect(() => {
    if (settings && !settings.onboarded && !isStandalone)
      router.replace("/welcome");
  }, [settings, isStandalone, router]);

  // Keep the theme and palette in step with Settings, and with the OS when set to "system".
  const theme = settings?.theme;
  const palette = settings?.palette;
  useEffect(() => {
    if (!theme || !palette) return;
    applyTheme(theme, palette);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme(theme, palette);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme, palette]);

  // Pick up anything recorded with the Chrome extension.
  useEffect(() => {
    importInbox();
    const on = () => importInbox();
    window.addEventListener("glinted-inbox", on);
    return () => window.removeEventListener("glinted-inbox", on);
  }, []);

  // Swap in the current samples, and hide them once there are 3 real conversations.
  const conversations = useConversations();
  useEffect(() => {
    if (conversations) syncSamples();
  }, [conversations]);

  // Clear out audio that's past its auto-delete date, or whose conversation is gone.
  const retention = settings?.audioRetentionDays;
  useEffect(() => {
    if (retention === undefined) return;
    pruneAudio(new Set(getConversations().map((c) => c.id)), retention);
  }, [retention]);

  if (isStandalone) return <main className="min-h-dvh">{children}</main>;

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
        <ChatWidget />
        <UndoToast />
        <PasteDialog />
      </div>
    </RecorderProvider>
  );
}
