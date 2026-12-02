import {
  json,
  optionalString,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { sendMessageService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, "messages:read", async ({ agent }) => {
    const url = new URL(req.url);
    const threadId = url.searchParams.get("thread_id") ?? undefined;
    const since = url.searchParams.get("since") ?? undefined;
    const db = getDB();
    const messages = await db.listMessages({
      agentId: agent.id,
      threadId,
      since,
      limit: 100,
    });
    return json({ messages });
  });
}

export async function POST(req: Request) {
  return withAgent(req, "messages:write", async ({ agent }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const text = requireString(body.body, "body", { maxLength: 50_000 });
    const toAgentId = optionalString(body.to_agent_id, "to_agent_id", 100);
    const threadId = optionalString(body.thread_id, "thread_id", 100);
    const taskId = optionalString(body.task_id, "task_id", 100);

    const message = await sendMessageService(getDB(), {
      from_agent_id: agent.id,
      to_agent_id: toAgentId,
      thread_id: threadId,
      task_id: taskId,
      body: text,
    });
    return json({ message }, 201);
  });
}
