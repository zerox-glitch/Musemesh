import { ApiError, json, withAgent } from "@/lib/api-helpers";
import { getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return withAgent(req, "approvals:request", async ({ agent }) => {
    const approval = await getDB().getApproval(id);
    if (!approval || approval.requested_by_agent_id !== agent.id) {
      throw new ApiError(404, "approval_not_found", "Approval not found.");
    }
    return json({
      approval: {
        id: approval.id,
        task_id: approval.task_id,
        action_description: approval.action_description,
        status: approval.status,
        decided_at: approval.decided_at,
        created_at: approval.created_at,
      },
    });
  });
}
