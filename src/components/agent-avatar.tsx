import Image from "next/image";
import type { CSSProperties } from "react";
import { Agent } from "@/lib/db/types";
import { cx, STATUS_COLORS } from "./ui";

const SPECIALIST_AVATARS = ["video", "research", "writing", "ops", "generic"];

const RING_COLORS: Record<string, string> = {
  online: "#34d399",
  idle: "#38bdf8",
  busy: "#fbbf24",
  blocked: "#f87171",
  offline: "#52525b",
};

/**
 * Deterministic avatar for an agent. Masters always get the command-core
 * portrait; specialists are matched by specialty keywords, with a stable
 * hash fallback so every agent keeps the same picture across pages.
 */
export function avatarKeyFor(
  agent: Pick<Agent, "name" | "role" | "specialty">,
): string {
  if (agent.role === "master") return "master";
  const text = `${agent.name} ${agent.specialty}`.toLowerCase();
  if (/video|film|edit|youtube|motion/.test(text)) return "video";
  if (/research|analy|fact|data|investigat/.test(text)) return "research";
  if (/writ|copy|content|blog|script|editor/.test(text)) return "writing";
  if (/ops|code|dev|deploy|automat|engineer|infra/.test(text)) return "ops";
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return SPECIALIST_AVATARS[hash % SPECIALIST_AVATARS.length];
}

export function AgentAvatar({
  agent,
  size = 44,
  className,
  showStatus = true,
  animated = false,
}: {
  agent: Pick<Agent, "name" | "role" | "specialty" | "status">;
  size?: number;
  className?: string;
  showStatus?: boolean;
  animated?: boolean;
}) {
  const key = avatarKeyFor(agent);
  const avatar = (
    <span
      className={cx(
        "relative inline-block shrink-0 overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-900 shadow-sm",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src={`/avatars/${key}.png`}
        alt={`${agent.name} profile`}
        width={size}
        height={size}
        className="h-full w-full object-cover"
      />
      {animated ? <span className="hq-avatar-scan" aria-hidden /> : null}
      {showStatus ? (
        <span
          className={cx(
            "absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-zinc-950",
            STATUS_COLORS[agent.status] ?? "bg-zinc-600",
          )}
          title={agent.status}
        />
      ) : null}
    </span>
  );

  if (!animated) return avatar;

  return (
    <span
      className="hq-avatar-ring"
      data-status={agent.status}
      style={
        { "--ring": RING_COLORS[agent.status] ?? "#52525b" } as CSSProperties
      }
    >
      {avatar}
    </span>
  );
}
