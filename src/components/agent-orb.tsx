import type { CSSProperties } from "react";
import Image from "next/image";
import type { Agent } from "@/lib/db/types";
import { cx } from "./ui";

const TONES = ["teal", "violet", "azure", "rose"] as const;
type OrbTone = (typeof TONES)[number];

const ORB_PORTRAITS = ["worker", "video", "master"] as const;

function hashText(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function toneFor(agent: Pick<Agent, "name" | "role" | "specialty">) {
  if (agent.role === "master") return "gold";
  const text = `${agent.name} ${agent.specialty}`;
  return TONES[hashText(text) % TONES.length];
}

/**
 * The supplied mission-control artwork uses luminous, cloudy portraits rather
 * than flat monograms. Keep those portraits deterministic for every real
 * agent while preserving the role/specialty matches from the reference.
 */
function portraitFor(agent: Pick<Agent, "name" | "role" | "specialty">) {
  if (agent.role === "master") return "master";
  const text = `${agent.name} ${agent.specialty}`.toLowerCase();
  if (/video|film|edit|youtube|motion/.test(text)) return "video";
  if (/worker|ops|general|code|dev|deploy|automat|engineer|infra/.test(text)) {
    return "worker";
  }
  return ORB_PORTRAITS[hashText(text) % ORB_PORTRAITS.length];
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
  tone,
}: {
  agent: Pick<Agent, "name" | "role" | "specialty" | "status">;
  size?: number;
  className?: string;
  pulse?: boolean;
  tone?: OrbTone;
}) {
  const resolvedTone = tone ?? toneFor(agent);
  const portrait = portraitFor(agent);
  return (
    <span
      className={cx(
        "agent-orb",
        `agent-orb-${resolvedTone}`,
        `agent-status-${agent.status}`,
        className,
      )}
      style={{ width: size, height: size } as CSSProperties}
      title={`${agent.name} · ${agent.status}`}
    >
      <span className="agent-orb-core">
        {/* The portrait already carries the reference's cloudy glass and
            luminous rim; the surrounding CSS supplies live status light. */}
        <Image
          src={`/orbs/${portrait}.png`}
          alt=""
          aria-hidden
          width={512}
          height={512}
          className="agent-orb-portrait"
          draggable={false}
          unoptimized
          loading="eager"
        />
      </span>
      {pulse ? <span className="agent-orb-pulse" aria-hidden /> : null}
    </span>
  );
}
