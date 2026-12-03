import { ensureSeed, getDB } from "@/lib/db";
import { runMaintenance } from "@/lib/services";
import { AgentAvatar } from "@/components/agent-avatar";
import { BroadcastComposer } from "@/components/hq/broadcast-composer";
import { CountUp } from "@/components/hq/count-up";
import { LiveClock } from "@/components/hq/live-clock";
import { MeshBackground } from "@/components/hq/mesh-background";
import { MeshMap } from "@/components/hq/mesh-map";
import { ReactorCore } from "@/components/hq/reactor-core";
import { TiltCard } from "@/components/hq/tilt-card";
import { Transmission } from "@/components/hq/transmission";
import {
  Badge,
  Card,
  EmptyState,
  StatusDot,
  formatTs,
  relativeTs,
  taskTone,
} from "@/components/ui";

export const dynamic = "force-dynamic";

const ACTIVE_STATUSES = [
  "claimed",
  "in_progress",
  "blocked",
  "needs_approval",
];

export default async function OverviewPage() {
  await ensureSeed();
  const db = getDB();
  await runMaintenance(db);

  const [agents, tasks, approvals, events, messages] = await Promise.all([
    db.listAgents(),
    db.listTasks({ limit: 500 }),
    db.listApprovals({ status: "pending", limit: 100 }),
    db.listEvents({ limit: 60 }),
    db.listMessages({ limit: 200 }),
  ]);

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const queued = tasks.filter((t) => t.status === "queued").length;
  const active = tasks.filter((t) =>
    ["claimed", "in_progress"].includes(t.status),
  ).length;
  const blocked = tasks.filter((t) =>
    ["blocked", "needs_approval"].includes(t.status),
  ).length;
  const doneToday = tasks.filter(
    (t) =>
      t.status === "done" &&
      t.completed_at &&
      new Date(t.completed_at).getTime() >= startOfDay.getTime(),
  ).length;

  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown agent") : null;

  const stats = [
    { label: "Queued", value: queued, tone: "text-zinc-100" },
    { label: "Active", value: active, tone: "text-sky-300" },
    { label: "Blocked", value: blocked, tone: "text-amber-300" },
    {
      label: "Awaiting approval",
      value: approvals.length,
      tone: "text-amber-300",
    },
    { label: "Done today", value: doneToday, tone: "text-emerald-300" },
  ];

  return (
    <div className="space-y-6">
      {/* ------------------------- HQ HERO ------------------------- */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-900/40 bg-zinc-950/75 shadow-[0_0_90px_-32px_rgba(16,185,129,0.45)]">
        <div className="hq-aurora" />
        <MeshBackground className="absolute inset-0 h-full w-full opacity-70" />
        <div className="hq-grid-bg absolute inset-0 opacity-70" />
        <div className="hq-horizon" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent" />

        <div className="relative p-5 md:p-7">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.35em] text-emerald-400">
                <span className="hq-live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
                MuseMesh // Headquarters
              </div>
              <h1 className="hq-shimmer-text mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
                Agent command deck
              </h1>
              <p className="mt-2 max-w-lg text-sm text-zinc-400">
                Live operations across the mesh. Every signal is real.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[9px] uppercase tracking-[0.2em]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-800/60 bg-emerald-950/30 px-2.5 py-1 text-emerald-300">
                  <span className="hq-live-dot h-1 w-1 rounded-full bg-emerald-400" />
                  Mesh online
                </span>
                <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-zinc-400">
                  Secure channel
                </span>
                <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-zinc-400">
                  {agents.length} nodes linked
                </span>
              </div>
            </div>

            <div className="mx-auto flex flex-col items-center">
              <ReactorCore />
              <div className="mt-1 text-center font-mono">
                <LiveClock className="text-base text-zinc-200" />
                <p className="mt-1 text-[10px] text-zinc-500">
                  {agents.length} agents · {active} active · {queued} queued
                </p>
                <p className="mt-0.5 text-[9px] uppercase tracking-[0.3em] text-emerald-500/80">
                  uplink stable
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/55 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.25em] text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="hq-live-dot h-1 w-1 rounded-full bg-emerald-400" />
                Live topology
              </span>
              <span>mesh.net // {String(agents.length).padStart(2, "0")} nodes</span>
            </div>
            {agents.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-zinc-500">
                No agents linked yet. Create your first Muse in Agents &amp; Keys.
              </div>
            ) : (
              <MeshMap agents={agents} />
            )}
          </div>
        </div>
      </section>

      {/* ------------------------- LIVE COUNTERS ------------------------- */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="hq-stat relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 transition-colors hover:border-emerald-800/50"
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              {stat.label}
            </div>
            <CountUp
              value={stat.value}
              className={`mt-1 block font-mono text-3xl ${stat.tone}`}
            />
          </div>
        ))}
      </div>

      {/* ------------------------- COMMAND BROADCAST ------------------------- */}
      <section className="relative overflow-hidden rounded-xl border border-emerald-900/40 bg-gradient-to-br from-emerald-950/25 via-zinc-900/60 to-zinc-950 p-4 md:p-5">
        <div className="hq-grid-bg absolute inset-0 opacity-25" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-800/60 bg-emerald-950/40 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.5)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden
              >
                <path d="M22 2 11 13" />
                <path d="M22 2 15 22l-4-9-9-4Z" />
              </svg>
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Command broadcast
              </h2>
              <p className="text-xs text-zinc-500">
                Message the entire crew from the main deck — or pick one agent.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.25em] text-emerald-400">
            <span className="hq-live-dot h-1 w-1 rounded-full bg-emerald-400" />
            Dashboard uplink
          </span>
        </div>
        <div className="relative">
          <BroadcastComposer
            agents={agents.map((agent) => ({
              id: agent.id,
              name: agent.name,
            }))}
          />
        </div>
      </section>

      {/* ------------------------- AGENT STATIONS ------------------------- */}
      <Card
        title="Holographic agent stations"
        action={
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-emerald-400">
            <span className="hq-live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
            live feed
          </span>
        }
      >
        {agents.length === 0 ? (
          <EmptyState
            title="No agents yet"
            hint="Create your master and specialist Muses in Agents & Keys."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent, index) => {
              const agentTasks = tasks.filter(
                (t) => t.assigned_agent_id === agent.id,
              );
              const q = agentTasks.filter((t) => t.status === "queued").length;
              const a = agentTasks.filter((t) =>
                ["claimed", "in_progress"].includes(t.status),
              ).length;
              const currentTask = agentTasks
                .filter((t) => ACTIVE_STATUSES.includes(t.status))
                .sort((x, y) => y.updated_at.localeCompare(x.updated_at))[0];
              const lastMessage = messages.find(
                (m) => m.from_agent_id === agent.id,
              );
              const lastEvent = events.find((e) => e.agent_id === agent.id);

              let activity = "Idle — ready for work";
              let activityDot = "bg-sky-400";
              let working = false;
              if (currentTask) {
                if (currentTask.status === "in_progress") {
                  activity = `Working on “${currentTask.title}”`;
                  activityDot = "bg-emerald-400";
                  working = true;
                } else if (currentTask.status === "claimed") {
                  activity = `Starting “${currentTask.title}”`;
                  activityDot = "bg-sky-400";
                } else if (currentTask.status === "needs_approval") {
                  activity = `Waiting for approval: “${currentTask.title}”`;
                  activityDot = "bg-amber-400";
                } else {
                  activity = `Blocked on “${currentTask.title}”`;
                  activityDot = "bg-red-400";
                }
              } else if (agent.status === "offline") {
                activity = "Offline";
                activityDot = "bg-zinc-600";
              } else if (agent.status === "blocked") {
                activity = "Blocked — needs attention";
                activityDot = "bg-red-400";
              } else if (agent.status === "busy") {
                activity = "Busy — no active task reported";
                activityDot = "bg-amber-400";
              }

              return (
                <div
                  key={agent.id}
                  className="hq-fade-up"
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  <TiltCard
                    className={`hq-scan flex h-full flex-col rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900/95 to-zinc-950/95 p-4 ${
                      working ? "hq-station-active" : ""
                    }`}
                  >
                    <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />
                    <div className="flex items-start gap-3">
                    <div className="hq-float">
                      <AgentAvatar agent={agent} size={58} animated />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <StatusDot status={agent.status} />
                        <span className="truncate text-sm font-semibold text-zinc-100">
                          {agent.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {agent.specialty || "No specialty set"}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-zinc-600">
                        seen {relativeTs(agent.last_seen_at)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-mono text-[9px] tracking-widest text-zinc-700">
                        UNIT {String(index + 1).padStart(2, "0")}
                      </span>
                      <Badge tone={agent.role === "master" ? "violet" : "zinc"}>
                        {agent.role}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg border border-zinc-800/80 bg-black/30 p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.25em] text-zinc-500">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${activityDot} ${
                            working ? "animate-pulse" : ""
                          }`}
                        />
                        Current activity
                      </div>
                      {working ? (
                        <span className="hq-eq text-emerald-400" aria-hidden>
                          <span />
                          <span />
                          <span />
                          <span />
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 line-clamp-2 break-words text-sm leading-5 text-zinc-200">
                      {activity}
                    </p>
                    {currentTask ? (
                      <p className="mt-1 font-mono text-[10px] text-zinc-600">
                        {currentTask.priority} priority · updated{" "}
                        {relativeTs(currentTask.updated_at)}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-2 flex-1 rounded-lg border border-zinc-800/80 bg-black/30 p-3">
                    <div className="flex items-center justify-between">
                      <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-zinc-500">
                        Latest transmission
                      </div>
                      {working ? (
                        <span className="hq-eq text-emerald-400/80" aria-hidden>
                          <span />
                          <span />
                          <span />
                          <span />
                        </span>
                      ) : null}
                    </div>
                    {lastMessage ? (
                      <>
                        <p className="mt-1.5 line-clamp-3 break-words text-xs leading-5 text-zinc-300">
                          “<Transmission text={lastMessage.body} />”
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-zinc-600">
                          {relativeTs(lastMessage.created_at)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-zinc-600">
                        {lastEvent
                          ? `No transmissions yet · last event: ${lastEvent.type}`
                          : "No transmissions yet."}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-zinc-500">
                    <span>
                      queued <span className="text-zinc-200">{q}</span>
                    </span>
                    <span>
                      active <span className="text-zinc-200">{a}</span>
                    </span>
                  </div>
                  {agent.plan_note ? (
                    <p className="mt-2 rounded border border-zinc-800 bg-zinc-900/80 px-2 py-1 text-[11px] text-zinc-400">
                      {agent.plan_note}
                    </p>
                  ) : null}
                  </TiltCard>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ------------------------- EVENT STREAM ------------------------- */}
      <Card
        title="Live event stream"
        action={
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            <span className="hq-live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
            streaming
          </span>
        }
      >
        {events.length === 0 ? (
          <EmptyState
            title="No events yet"
            hint="Events appear here as agents claim tasks, post messages, and update memory."
          />
        ) : (
          <ol className="space-y-0">
            {events.map((event, index) => (
              <li
                key={event.id}
                className="hq-fade-up flex gap-3 border-b border-zinc-800/60 py-2 last:border-0"
                style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
              >
                <span className="w-14 shrink-0 pt-0.5 font-mono text-[11px] text-zinc-600">
                  #{event.seq}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={taskTone(event.type.replace("task_", ""))}>
                      {event.type}
                    </Badge>
                    {event.agent_id ? (
                      <span className="text-xs text-zinc-400">
                        {nameOf(event.agent_id)}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-600">system</span>
                    )}
                    <span className="text-[11px] text-zinc-600">
                      {formatTs(event.created_at)}
                    </span>
                  </div>
                  {Object.keys(event.payload).length > 0 ? (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-600">
                      {JSON.stringify(event.payload)}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
