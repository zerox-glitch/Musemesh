import {
  ApiError,
  json,
  optionalString,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { progressTaskService } from "@/lib/services";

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
    const status = requireString(body.status, "status", { maxLength: 30 });
    const message = optionalString(body.message, "message", 20_000);
    const updated = await progressTaskService(db, task, agent, {
      status,
      message,
    });
    return json({ task: updated });
  });
}
