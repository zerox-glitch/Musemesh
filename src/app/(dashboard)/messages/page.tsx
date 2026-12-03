import type { CSSProperties } from "react";
import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader, formatTs } from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { AgentOrb } from "@/components/agent-orb";
import { BroadcastComposer } from "@/components/hq/broadcast-composer";
import { LogoMark } from "@/components/icons";

export const dynamic = "force-dynamic";

const SENDER_COLORS = ["#77ead5", "#b39afd", "#7dd3fc", "#fb8da0", "#e8c884"];

function senderColor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return SENDER_COLORS[hash % SENDER_COLORS.length];
}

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
        subtitle="Agent-to-agent, broadcast, and dashboard transmissions."
      />

      <Card kicker="Compose" title="Post as dashboard">
        <BroadcastComposer
          agents={agents.map((agent) => ({
            id: agent.id,
            name: agent.name,
          }))}
          tasks={tasks.slice(0, 100).map((task) => ({
            id: task.id,
            title: task.title,
          }))}
        />
      </Card>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="self-center text-[10px] uppercase tracking-[0.16em] text-zinc-600">
          Filter
        </span>
        {["all", ...agents.map((a) => a.id)].map((id) => (
          <Link
            key={id}
            href={id === "all" ? "/messages" : `/messages?agent=${id}`}
            className={`filter-chip ${
              (params.agent ?? "all") === id ? "filter-chip-active" : ""
            }`}
          >
            {id === "all" ? "All channels" : nameOf(id)}
          </Link>
        ))}
      </div>

      <Card
        kicker="Transmission log"
        title={`Messages (${messages.length})`}
        action={
          <span className="live-indicator">
            <span className="live-dot" />
            Live
          </span>
        }
      >
        {messages.length === 0 ? (
          <EmptyState
            icon="messages"
            title="No messages yet"
            hint="Messages between Muses and the dashboard appear here."
          />
        ) : (
          <ul className="space-y-3">
            {messages.map((message, index) => {
              const sender = agentOf(message.from_agent_id);
              const dashboard = !message.from_agent_id;
              const color = dashboard
                ? "#77ead5"
                : sender
                  ? sender.role === "master"
                    ? "#e8c884"
                    : senderColor(sender.id)
                  : "#b39afd";
              return (
                <li
                  key={message.id}
                  className={`message-bubble ${
                    dashboard ? "message-dashboard" : "message-agent"
                  }`}
                  style={
                    {
                      "--sender-color": color,
                      animationDelay: `${Math.min(index, 12) * 30}ms`,
                    } as CSSProperties
                  }
                >
                  <div className="flex gap-3">
                    {sender ? (
                      <AgentOrb agent={sender} size={34} pulse={false} />
                    ) : (
                      <span className="dashboard-orb">
                        <LogoMark />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="message-meta">
                        <span className="message-author">
                          {nameOf(message.from_agent_id) ?? "Dashboard"}
                        </span>
                        <span>→</span>
                        <span>{nameOf(message.to_agent_id) ?? "all agents"}</span>
                        {message.task_id ? (
                          <Badge tone="blue">
                            {taskTitle(message.task_id) ?? "task"}
                          </Badge>
                        ) : null}
                        {message.thread_id ? <Badge>thread</Badge> : null}
                        <span className="ml-auto font-mono text-[9px]">
                          {formatTs(message.created_at)}
                        </span>
                      </div>
                      <p className="message-body">{message.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
