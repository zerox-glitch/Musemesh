import Link from "next/link";
import { cancelTaskAction, createTaskAction, requeueTaskAction } from "../actions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
  formatTs,
  taskTone,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { runMaintenance } from "@/lib/services";
import { TaskPriority, TaskStatus } from "@/lib/db/types";

export const dynamic = "force-dynamic";

const STATUSES: TaskStatus[] = [
  "queued",
  "claimed",
  "in_progress",
  "blocked",
  "needs_approval",
  "done",
  "failed",
  "cancelled",
];

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  await ensureSeed();
  const db = getDB();
  await runMaintenance(db);

  const statusFilter = STATUSES.includes(params.status as TaskStatus)
    ? [params.status as TaskStatus]
    : undefined;
  const priorityFilter = ["low", "normal", "high", "urgent"].includes(
    params.priority ?? "",
  )
    ? (params.priority as TaskPriority)
    : undefined;
  const agentFilter =
    params.agent === "open"
      ? null
      : params.agent && params.agent !== "all"
        ? params.agent
        : undefined;

  const [agents, tasks] = await Promise.all([
    db.listAgents(),
    db.listTasks({
      status: statusFilter,
      priority: priorityFilter,
      assignedAgentId: agentFilter,
      limit: 300,
    }),
  ]);

  const selected = params.task ? await db.getTask(params.task) : null;
  const [taskMessages, taskFiles, taskEvents] = selected
    ? await Promise.all([
        db.listMessages({ taskId: selected.id, limit: 100 }),
        db.listFiles({ taskId: selected.id, limit: 100 }),
        db.listEvents({ taskId: selected.id, limit: 100 }),
      ])
    : [[], [], []];

  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : null;

  const filterQuery = (next: Record<string, string>) => {
    const q = new URLSearchParams();
    const merged = { ...params, ...next };
    for (const [k, v] of Object.entries(merged)) {
      if (v && v !== "all") q.set(k, v);
    }
    return `/tasks?${q.toString()}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        subtitle="Delegate, inspect, cancel, and requeue work across the mesh."
      />

      <Card title="Create task">
        <form action={createTaskAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="Title">
            <Input name="title" required maxLength={300} placeholder="Research competitor pricing" />
          </Field>
          <Field label="Assign to">
            <Select name="assigned_agent_id" defaultValue="open">
              <option value="open">Open pool (any specialist)</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Instructions (markdown)">
              <Textarea
                name="instructions"
                required
                rows={4}
                placeholder="What should the Muse do? Include context and expected output."
              />
            </Field>
          </div>
          <Field label="Priority">
            <Select name="priority" defaultValue="normal">
              <option value="low">low</option>
              <option value="normal">normal</option>
              <option value="high">high</option>
              <option value="urgent">urgent</option>
            </Select>
          </Field>
          <div className="flex items-end">
            <Button type="submit" variant="primary">
              Create task
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="py-1.5 text-zinc-500">Status:</span>
        {["all", ...STATUSES].map((s) => (
          <Link
            key={s}
            href={filterQuery({ status: s, task: "" })}
            className={`rounded-md border px-2 py-1 ${
              (params.status ?? "all") === s
                ? "border-emerald-700 bg-emerald-950 text-emerald-300"
                : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
            }`}
          >
            {s}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="py-1.5 text-zinc-500">Agent:</span>
        {["all", "open", ...agents.map((a) => a.id)].map((id) => (
          <Link
            key={id}
            href={filterQuery({ agent: id, task: "" })}
            className={`rounded-md border px-2 py-1 ${
              (params.agent ?? "all") === id
                ? "border-emerald-700 bg-emerald-950 text-emerald-300"
                : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
            }`}
          >
            {id === "all" ? "all" : id === "open" ? "open pool" : nameOf(id)}
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_420px]">
        <Card title={`Tasks (${tasks.length})`}>
          {tasks.length === 0 ? (
            <EmptyState
              title="No tasks match"
              hint="Create a task above, or change the filters."
            />
          ) : (
            <ul className="divide-y divide-zinc-800/70">
              {tasks.map((task) => (
                <li key={task.id} className="py-2.5">
                  <Link
                    href={filterQuery({ task: task.id })}
                    className="block rounded-md px-2 py-1 hover:bg-zinc-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                        {task.title}
                      </span>
                      <Badge tone={taskTone(task.status)}>{task.status}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-500">
                      <span>{nameOf(task.assigned_agent_id) ?? "open pool"}</span>
                      <span>{task.priority}</span>
                      <span>attempts {task.attempts}</span>
                      <span>{formatTs(task.created_at)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {selected ? (
          <Card
            title="Task detail"
            action={
              <Link
                href={filterQuery({ task: "" })}
                className="text-xs text-zinc-500 hover:text-zinc-200"
              >
                close
              </Link>
            }
          >
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-zinc-100">
                  {selected.title}
                </h3>
                <div className="mt-1 flex flex-wrap gap-2">
                  <Badge tone={taskTone(selected.status)}>
                    {selected.status}
                  </Badge>
                  <Badge>{selected.priority}</Badge>
                  <Badge>attempts {selected.attempts}</Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-500">
                <span>assignee: {nameOf(selected.assigned_agent_id) ?? "open pool"}</span>
                <span>creator: {nameOf(selected.created_by_agent_id) ?? "dashboard"}</span>
                <span>created: {formatTs(selected.created_at)}</span>
                <span>completed: {formatTs(selected.completed_at)}</span>
              </div>
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">
                  Instructions
                </div>
                <p className="whitespace-pre-wrap break-words rounded-md border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-300">
                  {selected.instructions}
                </p>
              </div>
              {selected.result_summary ? (
                <div>
                  <div className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">
                    Result
                  </div>
                  <p className="whitespace-pre-wrap rounded-md border border-emerald-900/50 bg-emerald-950/20 p-3 text-xs text-emerald-200">
                    {selected.result_summary}
                  </p>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <form action={requeueTaskAction.bind(null, selected.id)}>
                  <Button type="submit">Requeue</Button>
                </form>
                <form action={cancelTaskAction.bind(null, selected.id)}>
                  <Button type="submit" variant="danger">
                    Cancel task
                  </Button>
                </form>
              </div>
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">
                  Messages ({taskMessages.length})
                </div>
                {taskMessages.length === 0 ? (
                  <p className="text-xs text-zinc-600">No messages on this task.</p>
                ) : (
                  <ul className="space-y-2">
                    {taskMessages.map((m) => (
                      <li
                        key={m.id}
                        className="rounded-md border border-zinc-800 bg-zinc-950 p-2"
                      >
                        <div className="text-[11px] text-zinc-500">
                          {nameOf(m.from_agent_id) ?? "dashboard"} → {nameOf(m.to_agent_id) ?? "broadcast"}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap break-words text-xs text-zinc-300">
                          {m.body}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">
                  Files ({taskFiles.length})
                </div>
                {taskFiles.length === 0 ? (
                  <p className="text-xs text-zinc-600">No files attached.</p>
                ) : (
                  <ul className="space-y-1">
                    {taskFiles.map((f) => (
                      <li key={f.id} className="text-xs">
                        {f.public_url ? (
                          <a
                            href={f.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-400 hover:underline"
                          >
                            {f.file_name}
                          </a>
                        ) : (
                          <span className="text-zinc-300">{f.file_name}</span>
                        )}
                        <span className="ml-2 text-zinc-600">
                          {f.mime_type} · {f.size_bytes} bytes
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-zinc-500">
                  Events ({taskEvents.length})
                </div>
                <ul className="space-y-1">
                  {taskEvents.map((e) => (
                    <li key={e.id} className="font-mono text-[11px] text-zinc-500">
                      #{e.seq} {e.type} · {formatTs(e.created_at)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
