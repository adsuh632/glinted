"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Animates the leading number in a stat ("23", "2 of 5", "4.1", "62%") up from zero.
 * Text after the number is kept as is. No animation under prefers-reduced-motion.
 */
export function CountUp({ value, duration = 600 }: { value: string; duration?: number }) {
  const match = /^(\d+(?:\.\d+)?)(.*)$/.exec(value);
  const target = match ? parseFloat(match[1]) : null;
  const decimals = match?.[1].includes(".") ? match[1].split(".")[1].length : 0;
  const rest = match?.[2] ?? "";
  const [shown, setShown] = useState<number | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    if (target == null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raf.current = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(raf.current);
    }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(target * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);

  if (target == null) return <>{value}</>;
  const n = shown ?? 0;
  return (
    <>
      <span aria-hidden>
        {n.toFixed(decimals)}
        {rest}
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}
