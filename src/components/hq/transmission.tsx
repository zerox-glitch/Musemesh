"use client";

import { useEffect, useRef } from "react";

function hash(text: string) {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

/**
 * Types out the latest real transmission once per browser session, then
 * leaves the full text in place. Screen readers always get the full body.
 */
export function Transmission({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = `hq-tx-${hash(text)}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
    } catch {
      seen = false;
    }
    if (reduced || seen) {
      el.textContent = text;
      return;
    }

    let index = 0;
    const step = Math.max(1, Math.ceil(text.length / 90));
    el.textContent = "";
    el.dataset.typing = "true";
    const id = setInterval(() => {
      index = Math.min(text.length, index + step);
      el.textContent = text.slice(0, index);
      if (index >= text.length) {
        clearInterval(id);
        delete el.dataset.typing;
        try {
          sessionStorage.setItem(key, "1");
        } catch {
          // Storage can be unavailable; the text is still fully readable.
        }
      }
    }, 16);
    return () => clearInterval(id);
  }, [key, text]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden className="hq-transmission">
        {text}
      </span>
    </>
  );
}
