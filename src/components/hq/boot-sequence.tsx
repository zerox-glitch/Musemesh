"use client";

import { useEffect, useRef } from "react";

/**
 * One-per-session cinematic boot overlay. The CSS animation also completes
 * without JS; reduced-motion and repeat visits remove it immediately.
 */
export function BootSequence() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("hq-booted") === "1";
      sessionStorage.setItem("hq-booted", "1");
    } catch {
      seen = false;
    }
    if (
      seen ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.remove();
      return;
    }
    const id = setTimeout(() => el.remove(), 1700);
    return () => clearTimeout(id);
  }, []);

  return (
    <div ref={ref} className="hq-boot" aria-hidden>
      <div className="hq-boot-inner">
        <div className="hq-boot-mark">M</div>
        <div className="hq-boot-title">MUSEMESH</div>
        <div className="hq-boot-subtitle">Headquarters uplink</div>
        <div className="hq-boot-bar">
          <span />
        </div>
        <div className="hq-boot-log">
          <span>mesh.link</span>
          <span>agents.sync</span>
          <span>secure.channel</span>
        </div>
      </div>
    </div>
  );
}