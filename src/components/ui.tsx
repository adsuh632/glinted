import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div>
        <h1 className="font-display text-[28px] leading-[1.1] md:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[14px] text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

/** A white card. Pass your own padding in className to replace the default p-5. */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  const hasPad = /(^|\s)(p|px|py)-/.test(className);
  return (
    <div
      className={`glass rounded-card border border-white/80 shadow-[var(--shadow-card)] ${hasPad ? "" : "p-5"} ${className}`}
      {...props}
    />
  );
}

export function Label({
  children,
  className = "",
  accent = false,
}: {
  children: ReactNode;
  className?: string;
  accent?: boolean;
}) {
  return (
    <p className={`text-[13px] ${accent ? "font-medium text-accent" : "text-muted"} ${className}`}>{children}</p>
  );
}

export function Chip({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "neutral" }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-[13px] ${
        tone === "accent" ? "bg-accent-tint text-accent" : "bg-black/[0.04] text-muted"
      }`}
    >
      {children}
    </span>
  );
}

const btn = {
  primary: "bg-ink text-on-ink hover:bg-ink/90",
  secondary: "border border-border bg-white/80 text-ink hover:bg-white",
  ghost: "text-muted hover:text-ink hover:bg-black/[0.04]",
  danger: "border border-warning/30 bg-card text-warning hover:bg-warning/5",
};
type BtnVariant = keyof typeof btn;
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: BtnVariant }) {
  return <button className={`${btnBase} ${btn[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: BtnVariant }) {
  return <Link className={`${btnBase} ${btn[variant]} ${className}`} {...props} />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[10px] bg-black/[0.05] ${className}`} />;
}

export function PageBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1120px] px-5 py-7 md:px-10 md:py-10 ${className}`}>{children}</div>;
}

/** The moodboard's soft gradient orb. Decorative only. */
export function Orb({ size = 48, className = "" }: { size?: number; className?: string }) {
  return <span aria-hidden className={`orb orb-drift inline-block shrink-0 ${className}`} style={{ width: size, height: size }} />;
}
