import {
  ApiError,
  json,
  optionalString,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { createTaskService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withAgent(req, "tasks:write", async ({ agent, key }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const title = requireString(body.title, "title", { maxLength: 300 });
    const instructions = requireString(body.instructions, "instructions", {
      maxLength: 50_000,
    });
    const priority = optionalString(body.priority, "priority", 20) ?? "normal";
    const assignedAgentId = optionalString(
      body.assigned_agent_id,
      "assigned_agent_id",
      100,
    );
    const specialty = optionalString(body.specialty, "specialty", 200);
    const openPool = body.open_pool === true;

    const canDelegate = key.scopes.includes("tasks:delegate");
    let targetAgentId: string | null;

    if (openPool) {
      if (!canDelegate) {
        throw new ApiError(
          403,
          "insufficient_scope",
          "Creating open-pool tasks requires the tasks:delegate scope.",
        );
      }
      targetAgentId = null;
    } else if (assignedAgentId) {
      if (assignedAgentId !== agent.id && !canDelegate) {
        throw new ApiError(
          403,
          "insufficient_scope",
          "Assigning tasks to another agent requires the tasks:delegate scope.",
        );
      }
      targetAgentId = assignedAgentId;
    } else if (specialty) {
      if (!canDelegate) {
        throw new ApiError(
          403,
          "insufficient_scope",
          "Assigning tasks by specialty requires the tasks:delegate scope.",
        );
      }
      targetAgentId = null; // resolved by specialty in the service
    } else {
      targetAgentId = agent.id;
    }

    const task = await createTaskService(getDB(), {
      title,
      instructions,
      priority,
      assigned_agent_id: targetAgentId,
      specialty: targetAgentId ? null : specialty,
      created_by_agent_id: agent.id,
    });

    return json({ task }, 201);
  });
}
