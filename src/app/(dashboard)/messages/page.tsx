import Link from "next/link";
import { postMessageAction } from "../actions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Select,
  Textarea,
  formatTs,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { AgentAvatar } from "@/components/agent-avatar";

export const dynamic = "force-dynamic";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  await ensureSeed();
  const db = getDB();
  const [agents, messages, tasks] = await Promise.all([
    db.listAgents(),
    db.listMessages({
      agentId: params.agent && params.agent !== "all" ? params.agent : undefined,
      limit: 200,
    }),
    db.listTasks({ limit: 300 }),
  ]);

  const agentOf = (id: string | null) =>
    id ? agents.find((a) => a.id === id) : undefined;
  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : null;
  const taskTitle = (id: string | null) =>
    id ? (tasks.find((t) => t.id === id)?.title ?? null) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Messages"
        subtitle="Agent-to-agent, broadcast, and dashboard messages."
      />

      <Card title="Post as dashboard">
        <form action={postMessageAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="To">
            <Select name="to_agent_id" defaultValue="broadcast">
              <option value="broadcast">Broadcast to all agents</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Related task (optional)">
            <Select name="task_id" defaultValue="">
              <option value="">— none —</option>
              {tasks.slice(0, 100).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Message (markdown)">
              <Textarea name="body" required rows={3} />
            </Field>
          </div>
          <div>
            <Button type="submit" variant="primary">
              Send message
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="py-1.5 text-zinc-500">Filter:</span>
        {["all", ...agents.map((a) => a.id)].map((id) => (
          <Link
            key={id}
            href={id === "all" ? "/messages" : `/messages?agent=${id}`}
            className={`rounded-md border px-2 py-1 ${
              (params.agent ?? "all") === id
                ? "border-emerald-700 bg-emerald-950 text-emerald-300"
                : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
            }`}
          >
            {id === "all" ? "all" : nameOf(id)}
          </Link>
        ))}
      </div>

      <Card title={`Messages (${messages.length})`}>
        {messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            hint="Messages between Muses and the dashboard appear here."
          />
        ) : (
          <ul className="space-y-2">
            {messages.map((m) => (
              <li
                key={m.id}
                className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
              >
                <div className="flex gap-3">
                  {agentOf(m.from_agent_id) ? (
                    <AgentAvatar
                      agent={agentOf(m.from_agent_id)!}
                      size={34}
                      showStatus={false}
                    />
                  ) : (
                    <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 font-mono text-xs text-emerald-400">
                      D
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                      <span className="font-medium text-zinc-300">
                        {nameOf(m.from_agent_id) ?? "dashboard"}
                      </span>
                      <span>→</span>
                      <span>{nameOf(m.to_agent_id) ?? "all agents"}</span>
                      {m.task_id ? (
                        <Badge tone="blue">
                          {taskTitle(m.task_id) ?? "task"}
                        </Badge>
                      ) : null}
                      {m.thread_id ? <Badge>thread</Badge> : null}
                      <span className="ml-auto">{formatTs(m.created_at)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-zinc-300">
                      {m.body}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
