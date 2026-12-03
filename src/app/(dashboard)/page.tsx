import { ensureSeed, getDB } from "@/lib/db";
import { runMaintenance } from "@/lib/services";
import { AgentAvatar } from "@/components/agent-avatar";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        subtitle="Live state of every Muse, task, and approval."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Queued" value={queued} />
        <StatCard label="Active" value={active} tone="blue" />
        <StatCard label="Blocked" value={blocked} tone="amber" />
        <StatCard
          label="Awaiting approval"
          value={approvals.length}
          tone="amber"
        />
        <StatCard label="Done today" value={doneToday} tone="green" />
      </div>

      <Card
        title="Agent stations"
        action={
          <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            live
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
            {agents.map((agent) => {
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
              if (currentTask) {
                if (currentTask.status === "in_progress") {
                  activity = `Working on “${currentTask.title}”`;
                  activityDot = "bg-emerald-400";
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
                  className="flex flex-col rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900/80 to-zinc-950/80 p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <AgentAvatar agent={agent} size={52} />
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
                      <p className="mt-1 text-[11px] text-zinc-600">
                        seen {relativeTs(agent.last_seen_at)}
                      </p>
                    </div>
                    <Badge tone={agent.role === "master" ? "violet" : "zinc"}>
                      {agent.role}
                    </Badge>
                  </div>

                  <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${activityDot} ${
                          currentTask?.status === "in_progress"
                            ? "animate-pulse"
                            : ""
                        }`}
                      />
                      Now
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-sm leading-5 text-zinc-200">
                      {activity}
                    </p>
                    {currentTask ? (
                      <p className="mt-1 text-[11px] text-zinc-600">
                        {currentTask.priority} priority · updated{" "}
                        {relativeTs(currentTask.updated_at)}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-2 flex-1 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      Latest message
                    </div>
                    {lastMessage ? (
                      <>
                        <p className="mt-1 line-clamp-3 break-words text-xs leading-5 text-zinc-300">
                          “{lastMessage.body}”
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-600">
                          {relativeTs(lastMessage.created_at)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-zinc-600">
                        {lastEvent
                          ? `No messages yet · last event: ${lastEvent.type}`
                          : "No messages yet."}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                    <span>
                      queued <span className="font-mono text-zinc-300">{q}</span>
                    </span>
                    <span>
                      active <span className="font-mono text-zinc-300">{a}</span>
                    </span>
                  </div>
                  {agent.plan_note ? (
                    <p className="mt-2 rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
                      {agent.plan_note}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Event timeline">
        {events.length === 0 ? (
          <EmptyState
            title="No events yet"
            hint="Events appear here as agents claim tasks, post messages, and update memory."
          />
        ) : (
          <ol className="space-y-0">
            {events.map((event) => (
              <li
                key={event.id}
                className="flex gap-3 border-b border-zinc-800/60 py-2 last:border-0"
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
