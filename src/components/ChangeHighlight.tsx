import type { ReactNode } from "react";

/**
 * Review-only marker for revision 4: a dashed accent outline and a small "New" or "Changed" tag
 * that names the change on hover. Shown only when NEXT_PUBLIC_SHOW_CHANGES=true (set in
 * .env.local), so it never appears in a production build. Removed entirely before deploying.
 */
const SHOW = process.env.NEXT_PUBLIC_SHOW_CHANGES === "true";

export function ChangeHighlight({
  label,
  children,
  inline = false,
  className = "",
}: {
  /** Starts with "New:" or "Changed:", e.g. "New: Glint score". */
  label: string;
  children: ReactNode;
  inline?: boolean;
  className?: string;
}) {
  if (!SHOW) return <>{children}</>;
  const kind = /^changed/i.test(label) ? "Changed" : "New";
  const name = label.replace(/^(new|changed):\s*/i, "");
  const Tag = inline ? "span" : "div";
  return (
    <Tag
      data-change={label}
      className={`group/chg relative rounded-[18px] outline-2 outline-offset-4 outline-dashed outline-[color-mix(in_oklab,var(--color-accent)_70%,transparent)] ${inline ? "inline-block" : "block"} ${className}`}
    >
      {children}
      <span
        className="pointer-events-auto absolute -right-2 -top-3 z-30 flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-on-ink shadow-[var(--shadow-card)]"
        title={label}
      >
        {kind}
        <span className="hidden max-w-[260px] truncate normal-case tracking-normal group-hover/chg:inline">: {name}</span>
      </span>
    </Tag>
  );
}
