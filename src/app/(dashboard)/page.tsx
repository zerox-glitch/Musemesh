import { ensureSeed, getDB } from "@/lib/db";
import { runMaintenance } from "@/lib/services";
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

export default async function OverviewPage() {
  await ensureSeed();
  const db = getDB();
  await runMaintenance(db);

  const [agents, tasks, approvals, events] = await Promise.all([
    db.listAgents(),
    db.listTasks({ limit: 500 }),
    db.listApprovals({ status: "pending", limit: 100 }),
    db.listEvents({ limit: 60 }),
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

      <Card title="Agents">
        {agents.length === 0 ? (
          <EmptyState
            title="No agents yet"
            hint="Create your master and specialist Muses in Agents & Keys."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent) => {
              const agentTasks = tasks.filter(
                (t) => t.assigned_agent_id === agent.id,
              );
              const q = agentTasks.filter((t) => t.status === "queued").length;
              const a = agentTasks.filter((t) =>
                ["claimed", "in_progress"].includes(t.status),
              ).length;
              return (
                <div
                  key={agent.id}
                  className="rounded-md border border-zinc-800 bg-zinc-950/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusDot status={agent.status} />
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {agent.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {agent.specialty || "No specialty set"}
                      </p>
                    </div>
                    <Badge tone={agent.role === "master" ? "violet" : "zinc"}>
                      {agent.role}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                    <span>
                      queued <span className="font-mono text-zinc-300">{q}</span>
                    </span>
                    <span>
                      active <span className="font-mono text-zinc-300">{a}</span>
                    </span>
                    <span>seen {relativeTs(agent.last_seen_at)}</span>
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
