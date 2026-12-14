"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { inDemo, useDemo, useSettings } from "@/lib/storage";
import { DemoBanner } from "./DemoBanner";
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

const ENTERED = "glinted.entered";
const noSubscribe = () => () => {};
function enteredThisTab() {
  try {
    return window.sessionStorage.getItem(ENTERED) === "1";
  } catch {
    return true;
  }
}
function markEntered() {
  try {
    window.sessionStorage.setItem(ENTERED, "1");
  } catch {
    /* ignore */
  }
}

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

  // Opening the site (a new tab or window at "/") always starts on the welcome page. Once it's
  // been shown in this tab, Home works as usual; links straight to other pages are left alone.
  const entered = useSyncExternalStore(noSubscribe, enteredThisTab, () => true);
  const entering = pathname === "/" && !entered;
  useEffect(() => {
    // Read the flag here, not from `entering`: during hydration that briefly says "entered".
    if (pathname === "/" && !enteredThisTab()) router.replace("/welcome");
    else markEntered();
  }, [pathname, router]);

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
  const demo = useDemo();
  useEffect(() => {
    if (demo) return; // extension recordings belong in your own account
    importInbox();
    const on = () => importInbox();
    window.addEventListener("glinted-inbox", on);
    return () => window.removeEventListener("glinted-inbox", on);
  }, [demo]);

  // Samples only in the demo, and always current there.
  const conversations = useConversations();
  useEffect(() => {
    if (conversations) syncSamples();
  }, [conversations]);

  // Clear out audio that's past its auto-delete date, or whose conversation is gone.
  const retention = settings?.audioRetentionDays;
  useEffect(() => {
    if (retention === undefined || inDemo()) return;
    pruneAudio(new Set(getConversations().map((c) => c.id)), retention);
  }, [retention]);

  if (isStandalone) return <main className="min-h-dvh">{children}</main>;
  if (entering) return null; // about to show the welcome page; don't flash Home first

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
          {demo && <DemoBanner />}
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
