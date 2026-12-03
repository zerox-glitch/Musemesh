"use client";

import { useSyncExternalStore } from "react";

/** Live UTC clock for the headquarters header. */
function subscribe(notify: () => void) {
  const id = setInterval(notify, 1000);
  return () => clearInterval(id);
}

const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => 0;

export function LiveClock({ className }: { className?: string }) {
  const seconds = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );
  const label =
    seconds === 0
      ? "--:--:--"
      : new Date(seconds * 1000).toISOString().slice(11, 19);
  return (
    <span className={className} suppressHydrationWarning>
      {label}
      <span className="text-emerald-500/70"> UTC</span>
    </span>
  );
}
