import { withAgent, json } from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { refreshDoorbell, runMaintenance } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, "tasks:read", async ({ agent, key }) => {
    const url = new URL(req.url);
    const sinceParam = url.searchParams.get("since");
    const sinceSeq = sinceParam ? Number.parseInt(sinceParam, 10) : undefined;
    if (sinceParam && (!Number.isFinite(sinceSeq) || sinceSeq! < 0)) {
      return json(
        {
          error: {
            code: "invalid_since",
            message: "since must be a non-negative integer event sequence.",
          },
        },
        400,
      );
    }

    const db = getDB();
    await runMaintenance(db);

    const canReadMessages = key.scopes.includes("messages:read");

    const tasks = await db.listTasks({
      assignedAgentId: agent.id,
      status: ["queued", "claimed", "in_progress", "blocked", "needs_approval"],
      limit: 100,
    });

    const messages = canReadMessages
      ? await db.listMessages({ agentId: agent.id, limit: 50 })
      : [];

    const events = await db.listEvents({
      agentId: agent.id,
      sinceSeq: Number.isFinite(sinceSeq) ? sinceSeq : undefined,
      limit: 100,
    });

    const unread = canReadMessages
      ? await db.countUnreadMessages(agent.id, agent.last_inbox_read_at)
      : 0;

    const openPool = await db.listTasks({
      assignedAgentId: null,
      status: ["queued"],
      limit: 50,
    });

    const now = new Date().toISOString();
    if (canReadMessages) {
      await db.updateAgent(agent.id, { last_inbox_read_at: now });
    }
    await refreshDoorbell(db, agent.id);
    const refreshed = await db.getAgent(agent.id);

    return json({
      agent: {
        id: agent.id,
        name: agent.name,
        role: agent.role,
        status: refreshed?.status ?? agent.status,
      },
      tasks,
      open_pool_tasks: openPool,
      messages,
      events,
      counts: {
        queued: tasks.filter((t) => t.status === "queued").length,
        active: tasks.filter((t) =>
          ["claimed", "in_progress"].includes(t.status),
        ).length,
        blocked: tasks.filter((t) =>
          ["blocked", "needs_approval"].includes(t.status),
        ).length,
        unread_messages: unread,
        open_pool: openPool.length,
      },
      doorbell: {
        pending: refreshed?.doorbell_pending ?? false,
        version: refreshed?.doorbell_version ?? 0,
      },
      server_time: now,
    });
  });
}
