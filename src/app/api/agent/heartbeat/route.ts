import { withAgent, json, parseJsonBody, requireString } from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { AgentStatus } from "@/lib/db/types";

export const dynamic = "force-dynamic";

const STATUSES: AgentStatus[] = ["online", "idle", "busy", "blocked"];

export async function POST(req: Request) {
  return withAgent(req, null, async ({ agent }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const status = requireString(body.status, "status") as AgentStatus;
    if (!STATUSES.includes(status)) {
      return json(
        {
          error: {
            code: "invalid_status",
            message: `status must be one of: ${STATUSES.join(", ")}.`,
          },
        },
        400,
      );
    }
    const note =
      typeof body.note === "string" ? body.note.slice(0, 500) : null;

    const db = getDB();
    const changed = agent.status !== status;
    const updated = await db.updateAgent(agent.id, {
      status,
      last_seen_at: new Date().toISOString(),
    });

    // Heartbeats are frequent; only audit status changes or explicit notes.
    if (changed || note) {
      await db.appendEvent({
        agent_id: agent.id,
        type: "agent_heartbeat",
        payload: { status, note },
      });
    }

    return json({
      agent: {
        id: updated!.id,
        name: updated!.name,
        status: updated!.status,
        last_seen_at: updated!.last_seen_at,
      },
    });
  });
}
