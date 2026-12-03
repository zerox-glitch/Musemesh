"use client";

import { useEffect, useRef, useState } from "react";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
import type { Agent, AgentEvent, Task } from "@/lib/db/types";
import { AgentOrb } from "@/components/agent-orb";
import { EmptyState } from "@/components/ui";

type Point = { x: number; y: number };

type Pulse = {
  id: string;
  from: string;
  to: string;
};

const CENTER: Point = { x: 50, y: 30 };
const ORB_TONES = ["teal", "violet", "azure", "rose"] as const;

function trailPath(from: Point, to: Point) {
  const ax = from.x * 10;
  const ay = from.y * 5;
  const bx = to.x * 10;
  const by = to.y * 5;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  return `M ${ax} ${ay} Q ${mx} ${my - 34} ${bx} ${by}`;
}

function layout(agents: Agent[]) {
  const master =
    agents.find((agent) => agent.role === "master") ?? agents[0] ?? null;
  const others = master
    ? agents
        .filter((agent) => agent.id !== master.id)
        .map((agent, index) => ({ agent, index }))
        .sort((a, b) => {
          // The reference composition balances the generalist on the left
          // and the video specialist on the right. Keep all other agents in
          // their real creation order.
          const rank = (agent: Agent) => {
            const text = `${agent.name} ${agent.specialty}`.toLowerCase();
            if (/worker|general|ops/.test(text)) return 0;
            if (/video|film|motion/.test(text)) return 2;
            return 1;
          };
          return rank(a.agent) - rank(b.agent) || a.index - b.index;
        })
        .map(({ agent }) => agent)
    : [];
  const points = new Map<string, Point>();
  if (master) points.set(master.id, CENTER);

  others.forEach((agent, index) => {
    if (others.length === 1) {
      points.set(agent.id, { x: 50, y: 73 });
      return;
    }
    if (others.length === 2) {
      points.set(agent.id, index === 0 ? { x: 21, y: 72.5 } : { x: 79, y: 72 });
      return;
    }
    // Spread any additional real agents around the lower constellation arc.
    const angle = 150 - (index * 120) / (others.length - 1);
    const radians = (angle * Math.PI) / 180;
    points.set(agent.id, {
      x: 50 + Math.cos(radians) * 32,
      y: 48 + Math.sin(radians) * 42,
    });
  });

  return { master, others, points };
}

function payloadString(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === "string" ? value : null;
}

/**
 * Live constellation. Positions and pulses are driven only by the real
 * agents, tasks, and event stream supplied by the server.
 */
export function Constellation({
  agents,
  tasks,
  events,
}: {
  agents: Agent[];
  tasks: Task[];
  events: AgentEvent[];
}) {
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const reducedMotion = usePrefersReducedMotion();
  const seenEvents = useRef<Set<string> | null>(null);
  const { master, others, points } = layout(agents);

  useEffect(() => {
    const currentIds = new Set(events.map((event) => event.id));
    if (seenEvents.current === null) {
      seenEvents.current = currentIds;
      return;
    }

    const fresh = events.filter((event) => !seenEvents.current!.has(event.id));
    seenEvents.current = currentIds;
    if (reducedMotion || fresh.length === 0 || agents.length === 0) return;

    const currentLayout = layout(agents);
    const taskMap = new Map(tasks.map((task) => [task.id, task]));
    const centerId = currentLayout.master?.id ?? agents[0].id;
    const additions: Pulse[] = [];
    const addPulse = (from: string | null, to: string | null, key: string) => {
      const source = from && currentLayout.points.has(from) ? from : centerId;
      // Dashboard-created tasks have no creator agent; route their real
      // events along the master trail instead of dropping the pulse.
      const target = to && currentLayout.points.has(to) ? to : centerId;
      if (source === target) return;
      additions.push({ id: `${key}-${source}-${target}`, from: source, to: target });
    };

    for (const event of fresh) {
      if (event.type === "message_posted") {
        const from = payloadString(event.payload, "from_agent_id");
        const to = payloadString(event.payload, "to_agent_id");
        if (to) {
          addPulse(from, to, event.id);
        } else {
          const recipients = agents.filter((agent) => agent.id !== from);
          for (const recipient of recipients) {
            addPulse(from, recipient.id, `${event.id}-${recipient.id}`);
          }
        }
        continue;
      }

      if (event.task_id) {
        const task = taskMap.get(event.task_id);
        if (task) {
          const actor = event.agent_id;
          const other =
            actor === task.assigned_agent_id
              ? task.created_by_agent_id
              : task.assigned_agent_id;
          addPulse(actor, other, event.id);
          continue;
        }
      }

      addPulse(event.agent_id, centerId, event.id);
    }

    if (additions.length === 0) return;
    const start = window.setTimeout(() => {
      setPulses((current) => [...current, ...additions]);
      for (const pulse of additions) {
        window.setTimeout(() => {
          setPulses((current) =>
            current.filter((item) => item.id !== pulse.id),
          );
        }, 1600);
      }
    }, 0);
    return () => window.clearTimeout(start);
  }, [agents, events, tasks, reducedMotion]);

  if (agents.length === 0 || !master) {
    return (
      <div className="p-6">
        <EmptyState
          icon="agents"
          title="No agents linked"
          hint="Create your first Muse in Agents & Keys to light up the constellation."
        />
      </div>
    );
  }

  const workerSize = others.length > 8 ? 44 : others.length > 5 ? 54 : 66;
  const pointFor = (id: string) => points.get(id) ?? CENTER;

  return (
    <div className="constellation">
      <svg
        className="constellation-lines"
        viewBox="0 0 1000 500"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="trail-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e8c884" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#77ead5" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#b39afd" stopOpacity="0.7" />
          </linearGradient>
          <filter id="pulse-glow" x="-300%" y="-300%" width="700%" height="700%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {others.map((agent) => {
          const point = pointFor(agent.id);
          return (
            <g key={`trail-${agent.id}`}>
              <path
                d={trailPath(CENTER, point)}
                className="trail"
              />
              <path
                d={trailPath(CENTER, point)}
                className="trail-flow"
              />
            </g>
          );
        })}

        {pulses.map((pulse) => {
          const from = pointFor(pulse.from);
          const to = pointFor(pulse.to);
          const path = trailPath(from, to);
          return (
            <g key={pulse.id}>
              <path
                d={path}
                className="trail-active"
              />
              {reducedMotion ? null : (
                <circle r="4" fill="#d7fff5" filter="url(#pulse-glow)">
                  <animateMotion
                    dur="1.15s"
                    repeatCount="1"
                    path={path}
                    fill="freeze"
                  />
                </circle>
              )}
            </g>
          );
        })}
      </svg>

      <div
        className="constellation-orb constellation-master"
        style={{ left: `${CENTER.x}%`, top: `${CENTER.y}%` }}
      >
        <span className="relative inline-grid">
          <AgentOrb agent={master} size={86} />
          {pulses
            .filter((pulse) => pulse.to === master.id)
            .map((pulse) => (
              <span key={pulse.id} className="orb-ripple" />
            ))}
        </span>
        <span className="orb-label">{master.name}</span>
      </div>

      {others.map((agent, index) => {
        const point = pointFor(agent.id);
        return (
          <div
            key={agent.id}
            className="constellation-orb"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          >
            <span className="relative inline-grid">
              <AgentOrb
                agent={agent}
                size={workerSize}
                tone={ORB_TONES[index % ORB_TONES.length]}
              />
              {pulses
                .filter((pulse) => pulse.to === agent.id)
                .map((pulse) => (
                  <span key={pulse.id} className="orb-ripple" />
                ))}
            </span>
            <span className="orb-label">{agent.name}</span>
          </div>
        );
      })}
    </div>
  );
}
