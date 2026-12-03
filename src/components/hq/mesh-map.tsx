import { Agent } from "@/lib/db/types";
import { avatarKeyFor } from "../agent-avatar";

const STATUS_HEX: Record<string, string> = {
  online: "#34d399",
  idle: "#38bdf8",
  busy: "#fbbf24",
  blocked: "#f87171",
  offline: "#52525b",
};

/**
 * Live topology view: every real agent is a node linked to the mesh hub.
 * Lines animate; node color reflects the agent's actual presence status.
 */
export function MeshMap({ agents }: { agents: Agent[] }) {
  const width = 960;
  const height = 172;
  const hub = { x: width / 2, y: 30 };
  const nodes = agents.map((agent, index) => {
    const x =
      agents.length === 1
        ? width / 2
        : 70 + (index * (width - 140)) / (agents.length - 1);
    return { agent, x, y: 110 };
  });

  return (
    <div>
      <div className="overflow-x-auto">
        <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[172px] w-full min-w-[680px]"
        role="img"
        aria-label="Live agent mesh topology"
      >
        <defs>
          <radialGradient id="hq-hub-glow">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </radialGradient>
          {nodes.map((node, index) => (
            <clipPath key={node.agent.id} id={`hq-avatar-clip-${index}`}>
              <circle cx={node.x} cy={node.y} r="17" />
            </clipPath>
          ))}
        </defs>

        <circle cx={hub.x} cy={hub.y} r="44" fill="url(#hq-hub-glow)" />

        {nodes.map((node) => {
          const color = STATUS_HEX[node.agent.status] ?? STATUS_HEX.offline;
          return (
            <line
              key={`link-${node.agent.id}`}
              x1={hub.x}
              y1={hub.y + 10}
              x2={node.x}
              y2={node.y - 18}
              stroke={color}
              strokeOpacity="0.35"
              strokeWidth="1.2"
              className="hq-link"
            />
          );
        })}

        <g>
          <circle
            cx={hub.x}
            cy={hub.y}
            r="16"
            fill="#34d399"
            opacity="0.35"
            className="hq-node-pulse"
          />
          <circle
            cx={hub.x}
            cy={hub.y}
            r="10"
            fill="#052e1f"
            stroke="#34d399"
            strokeWidth="1.5"
          />
          <text
            x={hub.x}
            y={hub.y + 3.5}
            textAnchor="middle"
            fontSize="8"
            fontFamily="ui-monospace, monospace"
            fill="#6ee7b7"
          >
            M
          </text>
        </g>

        {nodes.map((node, index) => {
          const color = STATUS_HEX[node.agent.status] ?? STATUS_HEX.offline;
          const label =
            node.agent.name.length > 16
              ? `${node.agent.name.slice(0, 15)}…`
              : node.agent.name;
          return (
            <g key={node.agent.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r="20"
                fill={color}
                opacity="0.22"
                className="hq-node-pulse"
                style={{ animationDelay: `${index * 0.35}s` }}
              />
              <circle
                cx={node.x}
                cy={node.y}
                r="18"
                fill="#09090b"
                stroke={color}
                strokeWidth="1.2"
              />
              <image
                href={`/avatars/${avatarKeyFor(node.agent)}.png`}
                x={node.x - 16}
                y={node.y - 16}
                width="32"
                height="32"
                clipPath={`url(#hq-avatar-clip-${index})`}
                preserveAspectRatio="xMidYMid slice"
              />
              <text
                x={node.x}
                y={node.y + 36}
                textAnchor="middle"
                fontSize="11"
                fontFamily="ui-monospace, monospace"
                fill="#a1a1aa"
              >
                {label}
              </text>
              <text
                x={node.x}
                y={node.y + 50}
                textAnchor="middle"
                fontSize="9"
                fontFamily="ui-monospace, monospace"
                fill={color}
                opacity="0.85"
              >
                {node.agent.status}
              </text>
            </g>
          );
        })}
        </svg>
      </div>
      <p className="px-3 pb-2 font-mono text-[9px] uppercase tracking-[0.25em] text-zinc-600 md:hidden">
        swipe to inspect the mesh
      </p>
    </div>
  );
}
