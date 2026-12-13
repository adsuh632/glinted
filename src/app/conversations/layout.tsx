"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { momentsLabel, visibleFlags } from "@/lib/flags";
import { formatDay, formatDuration } from "@/lib/metrics";
import { useConversations, useSettings } from "@/lib/storage";
import { useDrawerOpen } from "@/lib/ui-store";
import { Skeleton } from "@/components/ui";
import { PendingRow } from "@/components/PendingRow";
import { ConversationMenu } from "@/components/conversation/ConversationMenu";

export default function ConversationsLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ id?: string }>();
  const conversations = useConversations();
  const settings = useSettings();
  const [query, setQuery] = useState("");
  const drawerOpen = useDrawerOpen();

  const list = (conversations ?? []).filter((c) =>
    (c.title + " " + c.transcript).toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="flex min-h-dvh">
      <section
        aria-label="Conversation list"
        hidden={drawerOpen}
        className={`shrink-0 border-white/70 px-4 py-6 md:sticky md:top-0 md:block md:h-dvh md:w-[300px] md:overflow-y-auto md:border-r md:bg-white/35 ${
          params.id ? "hidden" : "w-full"
        }`}
      >
        <h1 className="px-2 font-display text-[22px] leading-none">Conversations</h1>
        <label className="sr-only" htmlFor="conv-search">Search conversations</label>
        <input
          id="conv-search"
          type="search"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mt-4 w-full rounded-full border border-white/80 bg-white/80 px-4 py-2 text-[14px] placeholder:text-muted"
        />
        <ul className="mt-3 flex flex-col gap-1">
          <PendingRow className="px-3" />
          {!conversations || !settings
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)
            : list.map((c) => {
                const active = params.id === c.id;
                return (
                  <li key={c.id} className="group/row relative">
                    <Link
                      href={`/conversations/${c.id}`}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-[14px] py-3 pl-3 pr-11 transition-colors duration-150 ${
                        active ? "bg-white shadow-[var(--shadow-card)]" : "hover:bg-white/60"
                      }`}
                    >
                      <span className="block truncate text-[14px] font-medium">{c.title}</span>
                      <span className="text-[13px] text-muted">
                        {formatDay(c.createdAt)} · {formatDuration(c.durationSec)} ·{" "}
                        {momentsLabel(visibleFlags(c, settings.priorities).length)}
                        {c.isSample && " · Sample"}
                      </span>
                    </Link>
                    <ConversationMenu
                      conversation={c}
                      viewing={active}
                      openTo="left"
                      className="absolute right-1.5 top-1.5 transition-opacity duration-150 md:opacity-0 md:focus-within:opacity-100 md:group-hover/row:opacity-100 md:has-[[aria-expanded=true]]:opacity-100"
                    />
                  </li>
                );
              })}
          {conversations && list.length === 0 && (
            <li className="px-3 py-6 text-[14px] text-muted">
              {query ? "No matches." : "No conversations yet."}
            </li>
          )}
        </ul>
      </section>
      <div
        className={`min-w-0 flex-1 transition-[padding] duration-200 ${drawerOpen ? "md:pr-[480px]" : ""} ${
          params.id ? "" : "hidden md:block"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
