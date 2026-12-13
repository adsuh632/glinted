"use client";

import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { useSettings } from "@/lib/storage";
import { SIGNAL_INFO } from "@/lib/priorities";
import { SIGNALS } from "@/lib/types";
import { ButtonLink, Orb } from "@/components/ui";
import { LockIcon, MicIcon, SparkIcon } from "@/components/icons";
import { SignalTag } from "@/components/recap/SignalTag";
import { Demo } from "@/components/welcome/Demo";

const STEPS = [
  {
    icon: <MicIcon width={18} height={18} />,
    title: "Talk like you normally would",
    body: "Hit the pill or hold Space, then tell a story, explain a project, or catch up with a friend. It works on any website with the Chrome extension.",
  },
  {
    icon: <SignalTag signal="check-in" size="md" />,
    title: "See where you lost them",
    body: "Your exact words come back with the moments that matter to you highlighted, each one tagged with what happened and why.",
  },
  {
    icon: <SparkIcon width={18} height={18} />,
    title: "Find a better way to say it",
    body: "Three rewrites for each moment, in your own voice. Pick the one that sounds like you and glinted learns your style.",
  },
];

/** The front door: what glinted is, a demo you can click, and a way in. No account needed. */
export default function WelcomePage() {
  const settings = useSettings();
  const returning = !!settings?.onboarded;
  const cta = returning
    ? { href: "/", label: `Open ${APP_NAME}` }
    : { href: "/onboarding", label: "Get started" };

  return (
    <div className="relative overflow-x-clip">
      <header className="mx-auto flex max-w-[1120px] items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/welcome" className="flex items-center gap-2.5">
          <span aria-hidden className="orb inline-block size-6" />
          <span className="font-display text-[19px] leading-none">{APP_NAME}</span>
        </Link>
        <nav className="flex items-center gap-2">
          <a href="#demo" className="hidden rounded-full px-4 py-2 text-[14px] text-muted hover:text-ink sm:inline-block">
            Try the demo
          </a>
          <ButtonLink href={cta.href}>{cta.label}</ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-[1120px] px-6 pb-16 pt-10 sm:px-10 md:pt-20">
          <Orb size={88} />
          <h1 className="mt-8 max-w-[760px] font-display text-[40px] leading-[1.05] sm:text-[56px]">
            Hear what you said. Find a better way to say it.
          </h1>
          <p className="mt-5 max-w-[560px] text-[17px] leading-relaxed text-muted">
            {APP_NAME} plays your conversations back in your own words, shows where you probably lost
            the listener, and suggests better ways to say it, still sounding like you.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href={cta.href} className="px-6 py-3 text-[15px]">
              {cta.label}
            </ButtonLink>
            <ButtonLink href="#demo" variant="secondary" className="px-6 py-3 text-[15px]">
              Try the demo
            </ButtonLink>
          </div>
          <p className="mt-4 flex items-center gap-2 text-[13px] text-muted">
            <LockIcon width={14} height={14} />
            No account. Everything stays on this device.
          </p>
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-[1120px] px-6 py-12 sm:px-10">
          <h2 id="how" className="font-display text-[28px] leading-tight">How it works</h2>
          <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="glass rounded-[20px] border border-white/80 p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between">
                  <span className="grid h-8 min-w-8 place-items-center rounded-full bg-accent-tint px-2 text-accent">{s.icon}</span>
                  <span className="text-[12px] tabular-nums text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-4 text-[16px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="demo" aria-labelledby="demo-title" className="mx-auto max-w-[1120px] scroll-mt-6 px-6 py-12 sm:px-10">
          <p className="text-[13px] font-medium text-accent">Try it</p>
          <h2 id="demo-title" className="mt-1 font-display text-[28px] leading-tight">
            A story that didn’t land, and how to fix it
          </h2>
          <p className="mt-2 max-w-[600px] text-[15px] text-muted">
            This is a real recap of a sample recording. Nothing here is saved.
          </p>
          <div className="mt-6">
            <Demo />
          </div>
        </section>

        <section aria-labelledby="signals" className="mx-auto max-w-[1120px] px-6 py-12 sm:px-10">
          <h2 id="signals" className="font-display text-[28px] leading-tight">What it listens for</h2>
          <p className="mt-2 max-w-[600px] text-[15px] text-muted">
            You pick 1–3 things you care about, like getting to the point or naming the feeling. Only
            those get flagged. Everything else stays neutral.
          </p>
          <ul className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            {SIGNALS.map((s) => (
              <li key={s} className="flex items-start gap-3">
                <span className="w-[118px] shrink-0 pt-0.5">
                  <SignalTag signal={s} size="md" />
                </span>
                <span className="text-[14px] leading-relaxed text-muted">{SIGNAL_INFO[s].meaning}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-[1120px] px-6 pb-20 pt-12 sm:px-10">
          <div className="glass flex flex-col items-start gap-6 rounded-[24px] border border-white/80 p-7 shadow-[var(--shadow-card)] md:flex-row md:items-center md:justify-between md:p-10">
            <div className="max-w-[560px]">
              <h2 className="font-display text-[26px] leading-tight">Private by design</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Your conversations and their audio are saved only on this device. Transcripts are sent
                to AI for analysis and aren’t stored there. There’s no account to make, and you can
                delete everything in Settings.
              </p>
            </div>
            <ButtonLink href={cta.href} className="shrink-0 px-6 py-3 text-[15px]">
              {cta.label}
            </ButtonLink>
          </div>
        </section>
      </main>
    </div>
  );
}
