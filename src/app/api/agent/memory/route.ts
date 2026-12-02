import {
  json,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { upsertMemoryService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, "memory:read", async () => {
    const url = new URL(req.url);
    const namespace = url.searchParams.get("namespace") ?? undefined;
    const key = url.searchParams.get("key") ?? undefined;
    const db = getDB();
    if (namespace && key) {
      const entry = await db.getMemory(namespace, key);
      return json({ entry });
    }
    const entries = await db.listMemory({ namespace, key });
    return json({ entries });
  });
}

export async function PUT(req: Request) {
  return withAgent(req, "memory:write", async ({ agent }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const namespace = requireString(body.namespace, "namespace", {
      maxLength: 200,
    });
    const key = requireString(body.key, "key", { maxLength: 200 });
    let value: string;
    if (typeof body.value === "string") {
      value = body.value;
    } else if (body.value !== undefined && body.value !== null) {
      value = JSON.stringify(body.value);
    } else {
      return json(
        {
          error: {
            code: "invalid_field",
            message: '"value" is required (string or JSON).',
          },
        },
        400,
      );
    }
    if (value.length > 100_000) {
      return json(
        {
          error: {
            code: "invalid_field",
            message: '"value" must be at most 100000 characters.',
          },
        },
        400,
      );
    }
    const entry = await upsertMemoryService(getDB(), {
      namespace,
      key,
      value,
      updated_by_agent_id: agent.id,
    });
    return json({ entry });
  });
}
