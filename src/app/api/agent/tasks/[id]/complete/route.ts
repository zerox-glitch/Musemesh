import {
  ApiError,
  json,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { completeTaskService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return withAgent(req, "tasks:write", async ({ agent }) => {
    const db = getDB();
    const task = await db.getTask(id);
    if (!task) throw new ApiError(404, "task_not_found", "Task not found.");
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const resultSummary = requireString(
      body.result_summary,
      "result_summary",
      { maxLength: 20_000 },
    );
    const resultPayload =
      body.result_payload &&
      typeof body.result_payload === "object" &&
      !Array.isArray(body.result_payload)
        ? (body.result_payload as Record<string, unknown>)
        : null;
    const updated = await completeTaskService(db, task, agent, {
      result_summary: resultSummary,
      result_payload: resultPayload,
    });
    return json({ task: updated });
  });
}
