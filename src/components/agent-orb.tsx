import type { CSSProperties } from "react";
import type { Agent } from "@/lib/db/types";
import { cx } from "./ui";
import { LogoMark } from "./icons";

const TONES = ["teal", "violet", "azure", "rose"] as const;

function toneFor(agent: Pick<Agent, "name" | "role" | "specialty">) {
  if (agent.role === "master") return "gold";
  const text = `${agent.name} ${agent.specialty}`;
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "M";
}

/**
 * Glowing agent orb. Color is deterministic per agent; the outer ring and
 * motion reflect the agent's real presence status.
 */
export function AgentOrb({
  agent,
  size = 56,
  className,
  pulse = true,
}: {
  agent: Pick<Agent, "name" | "role" | "specialty" | "status">;
  size?: number;
  className?: string;
  pulse?: boolean;
}) {
  const tone = toneFor(agent);
  return (
    <span
      className={cx(
        "agent-orb",
        `agent-orb-${tone}`,
        `agent-status-${agent.status}`,
        className,
      )}
      style={{ width: size, height: size } as CSSProperties}
      title={`${agent.name} · ${agent.status}`}
    >
      <span className="agent-orb-core">
        {agent.role === "master" ? (
          <LogoMark className="agent-orb-logo" />
        ) : (
          <span className="agent-orb-initials">{initials(agent.name)}</span>
        )}
      </span>
      {pulse ? <span className="agent-orb-pulse" aria-hidden /> : null}
    </span>
  );
}
