import {
  json,
  optionalString,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { requestApprovalService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, "approvals:request", async ({ agent }) => {
    const approvals = await getDB().listApprovals({
      agentId: agent.id,
      limit: 100,
    });
    return json({ approvals });
  });
}

export async function POST(req: Request) {
  return withAgent(req, "approvals:request", async ({ agent }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const actionDescription = requireString(
      body.action_description,
      "action_description",
      { maxLength: 5000 },
    );
    const taskId = optionalString(body.task_id, "task_id", 100);
    const approval = await requestApprovalService(getDB(), {
      task_id: taskId,
      requested_by_agent_id: agent.id,
      action_description: actionDescription,
    });
    return json({ approval }, 201);
  });
}
