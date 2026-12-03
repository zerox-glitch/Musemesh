"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({ intervalMs = 7000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [last, setLast] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => {
      router.refresh();
      setLast(new Date());
    };
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);

  return (
    <span className="live-indicator">
      <span className="live-dot" />
      Live sync · {Math.round(intervalMs / 1000)}s
      {last ? ` · ${last.toISOString().slice(11, 19)} UTC` : ""}
    </span>
  );
}
