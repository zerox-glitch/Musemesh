import { withAgent, json } from "@/lib/api";
import { countQueuedForAgentSafe } from "./helpers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, null, async ({ agent, key }) => {
    return json({
      agent: {
        id: agent.id,
        name: agent.name,
        role: agent.role,
        specialty: agent.specialty,
        status: agent.status,
        last_seen_at: agent.last_seen_at,
      },
      key: {
        id: key.id,
        prefix: key.key_prefix,
        scopes: key.scopes,
        last_used_at: key.last_used_at,
      },
      queued_tasks: await countQueuedForAgentSafe(agent.id),
    });
  });
}
