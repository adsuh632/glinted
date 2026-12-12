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
    <header className="flex items-end justify-between gap-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[14px] text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      className={`rounded-card border border-border bg-card p-5 ${className}`}
      {...props}
    />
  );
}

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[13px] text-muted ${className}`}>{children}</p>;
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
  primary: "bg-ink text-white hover:bg-ink/90",
  secondary: "border border-border bg-card text-ink hover:bg-black/[0.02]",
  ghost: "text-muted hover:text-ink hover:bg-black/[0.04]",
  danger: "border border-warning/30 bg-card text-warning hover:bg-warning/5",
};
type BtnVariant = keyof typeof btn;
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-[14px] font-medium transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none";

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
  return <div className={`mx-auto w-full max-w-[1120px] px-10 py-10 ${className}`}>{children}</div>;
}
