import Link from "next/link";
import { ensureSeed, getDB } from "@/lib/db";
import { runMaintenance } from "@/lib/services";
import { AgentOrb } from "@/components/agent-orb";
import { Constellation } from "@/components/hq/constellation";
import { BroadcastComposer } from "@/components/hq/broadcast-composer";
import { Icon } from "@/components/icons";
import { LogoutCard } from "@/components/nav";
import {
  Badge,
  Card,
  EmptyState,
  StatCard,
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

  const [agents, tasks, approvals, events, messages, memory] = await Promise.all(
    [
      db.listAgents(),
      db.listTasks({ limit: 500 }),
      db.listApprovals({ status: "pending", limit: 100 }),
      db.listEvents({ limit: 80 }),
      db.listMessages({ limit: 1000 }),
      db.listMemory(),
    ],
  );

  const active = tasks.filter((task) =>
    ["claimed", "in_progress"].includes(task.status),
  ).length;
  const queued = tasks.filter((task) => task.status === "queued").length;
  const online = agents.filter((agent) => agent.status === "online").length;
  const unreadCounts = await Promise.all(
    agents.map((agent) =>
      db.countUnreadMessages(agent.id, agent.last_inbox_read_at),
    ),
  );
  const unread = unreadCounts.reduce((sum, count) => sum + count, 0);

  return (
    <div className="space-y-5">
      <section className="glass constellation-card overflow-hidden">
        <header className="constellation-header">
          <span className="constellation-heading">
            <span className="live-dot" />
            Live constellation
          </span>
          <span className="constellation-state">
            <span className="live-dot" />
            {online > 0 ? "Now active" : "Standby"}
          </span>
        </header>
        <Constellation agents={agents} tasks={tasks} events={events} />
      </section>

      <div className="stats-grid stagger grid grid-cols-3 gap-2.5 sm:gap-4">
        <StatCard
          label="Tasks"
          value={`${active} active`}
          icon="tasks"
          tone="teal"
          hint={`${queued} queued`}
        />
        <StatCard
          label="Messages"
          value={`${unread} unread`}
          icon="messages"
          tone="violet"
          hint={`${messages.length} total transmissions`}
        />
        <StatCard
          label="Approvals"
          value={`${approvals.length} pending`}
          icon="approvals"
          tone="gold"
          hint="Awaiting a decision"
        />
      </div>

      <div className="overview-secondary grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card
          kicker="Dashboard uplink"
          title="Quick transmission"
          action={
            <span className="live-indicator">
              <span className="live-dot" />
              Ready
            </span>
          }
        >
          <BroadcastComposer
            agents={agents.map((agent) => ({
              id: agent.id,
              name: agent.name,
            }))}
          />
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Link href="/memory" className="glass glass-hover more-link">
            <span className="more-icon">
              <Icon name="memory" className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="more-title">Shared memory</span>
              <span className="more-subtitle">
                {memory.length} durable {memory.length === 1 ? "entry" : "entries"}
              </span>
            </span>
            <Icon name="chevron" className="h-4 w-4 text-zinc-600" />
          </Link>
          <Link href="/approvals" className="glass glass-hover more-link">
            <span className="more-icon more-icon-gold">
              <Icon name="approvals" className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="more-title">Approvals</span>
              <span className="more-subtitle">
                {approvals.length} pending {approvals.length === 1 ? "decision" : "decisions"}
              </span>
            </span>
            <Icon name="chevron" className="h-4 w-4 text-zinc-600" />
          </Link>
          <LogoutCard />
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <div className="section-label">Crew status</div>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
              Agent roster
            </h2>
          </div>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1 text-xs text-teal-300/80 transition-colors hover:text-teal-200"
          >
            Manage agents
            <Icon name="chevron" className="h-3.5 w-3.5" />
          </Link>
        </div>

        {agents.length === 0 ? (
          <EmptyState
            icon="agents"
            title="No agents yet"
            hint="Create your master and specialist Muses in Agents & Keys."
          />
        ) : (
          <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent) => {
              const agentTasks = tasks.filter(
                (task) => task.assigned_agent_id === agent.id,
              );
              const agentQueued = agentTasks.filter(
                (task) => task.status === "queued",
              ).length;
              const agentActive = agentTasks.filter((task) =>
                ["claimed", "in_progress"].includes(task.status),
              ).length;
              const currentTask = agentTasks
                .filter((task) => ACTIVE_STATUSES.includes(task.status))
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
              const lastMessage = messages.find(
                (message) => message.from_agent_id === agent.id,
              );

              let activity = "Ready for the next assignment";
              if (currentTask) {
                activity =
                  currentTask.status === "in_progress"
                    ? `Working on “${currentTask.title}”`
                    : currentTask.status === "claimed"
                      ? `Starting “${currentTask.title}”`
                      : currentTask.status === "needs_approval"
                        ? `Approval needed: “${currentTask.title}”`
                        : `Blocked on “${currentTask.title}”`;
              } else if (agent.status === "offline") {
                activity = "Offline";
              } else if (agent.status === "blocked") {
                activity = "Blocked — needs attention";
              }

              return (
                <article key={agent.id} className="glass glass-hover flex flex-col p-[18px]">
                  <div className="flex items-start gap-3">
                    <AgentOrb agent={agent} size={54} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <StatusDot status={agent.status} />
                        <h3 className="truncate text-sm font-semibold text-zinc-100">
                          {agent.name}
                        </h3>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-zinc-500">
                        {agent.specialty || "No specialty set"}
                      </p>
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">
                        seen {relativeTs(agent.last_seen_at)}
                      </p>
                    </div>
                    <Badge tone={agent.role === "master" ? "gold" : "violet"}>
                      {agent.role}
                    </Badge>
                  </div>

                  <div className="inset-panel mt-4 p-3">
                    <div className="section-label">Current activity</div>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-zinc-200">
                      {activity}
                    </p>
                    {currentTask ? (
                      <p className="mt-1.5 font-mono text-[9px] text-zinc-600">
                        {currentTask.priority} priority · updated {relativeTs(currentTask.updated_at)}
                      </p>
                    ) : null}
                  </div>

                  <div className="inset-panel mt-2 flex-1 p-3">
                    <div className="section-label">Latest transmission</div>
                    {lastMessage ? (
                      <>
                        <p className="mt-2 line-clamp-3 text-xs leading-5 text-zinc-300">
                          “{lastMessage.body}”
                        </p>
                        <p className="mt-1.5 font-mono text-[9px] text-zinc-600">
                          {relativeTs(lastMessage.created_at)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-zinc-600">
                        No transmissions yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex gap-4 font-mono text-[10px] text-zinc-500">
                    <span>
                      queued <span className="text-zinc-200">{agentQueued}</span>
                    </span>
                    <span>
                      active <span className="text-zinc-200">{agentActive}</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Card
        kicker="Real activity"
        title="Live event stream"
        action={
          <span className="live-indicator">
            <span className="live-dot" />
            Streaming
          </span>
        }
      >
        {events.length === 0 ? (
          <EmptyState
            icon="activity"
            title="No events yet"
            hint="Events appear as agents claim tasks, post messages, and update memory."
          />
        ) : (
          <ol className="stagger space-y-0">
            {events.slice(0, 16).map((event) => (
              <li
                key={event.id}
                className="flex gap-3 border-b border-white/[0.045] py-2.5 last:border-0"
              >
                <span className="w-12 shrink-0 pt-0.5 font-mono text-[10px] text-zinc-600">
                  #{event.seq}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={taskTone(event.type.replace("task_", ""))}>
                      {event.type}
                    </Badge>
                    <span className="text-xs text-zinc-400">
                      {event.agent_id
                        ? (agents.find((agent) => agent.id === event.agent_id)
                            ?.name ?? "Unknown agent")
                        : "system"}
                    </span>
                    <span className="ml-auto text-[10px] text-zinc-600">
                      {formatTs(event.created_at)}
                    </span>
                  </div>
                  {Object.keys(event.payload).length > 0 ? (
                    <p className="mt-1 truncate font-mono text-[10px] text-zinc-600">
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
