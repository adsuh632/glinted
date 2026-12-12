"use client";

import { useParams } from "next/navigation";
import { formatDay, formatDuration } from "@/lib/metrics";
import { useConversations } from "@/lib/storage";
import { PageHeader, Skeleton } from "@/components/ui";

export default function RecapPage() {
  const { id } = useParams<{ id: string }>();
  const conversations = useConversations();

  if (!conversations) {
    return (
      <div className="px-10 py-10">
        <Skeleton className="h-9 w-80" />
        <Skeleton className="mt-8 h-40" />
      </div>
    );
  }
  const c = conversations.find((x) => x.id === id);
  if (!c) {
    return <div className="px-10 py-10 text-muted">This conversation isn&apos;t on this device.</div>;
  }

  return (
    <article className="max-w-[820px] px-10 py-10">
      <PageHeader
        title={c.title}
        subtitle={`${formatDay(c.createdAt)} · ${formatDuration(c.durationSec)} · your words, as you said them`}
      />
      <div className="mt-8 flex flex-col gap-7">
        {c.sections.map((s, i) => (
          <section key={i}>
            <h2 className="text-[13px] text-muted">{s.label}</h2>
            <p className="mt-2 text-[17px] leading-[1.7]">{s.text}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
