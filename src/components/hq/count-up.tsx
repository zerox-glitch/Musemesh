"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Animated number that eases from 0 to `value` on mount (and between
 * subsequent value changes). Renders the final value during SSR so the
 * static HTML always matches the data; honors reduced-motion.
 */
export function CountUp({
  value,
  className,
  durationMs = 1000,
}: {
  value: number;
  className?: string;
  durationMs?: number;
}) {
  const [shown, setShown] = useState(value);
  const reducedMotion = useRef(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }, []);

  useEffect(() => {
    if (reducedMotion.current) return;
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return <span className={className}>{shown}</span>;
}
