import {
  json,
  optionalString,
  parseJsonBody,
  requireString,
  withAgent,
} from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { registerFileService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withAgent(req, "files:write", async ({ agent }) => {
    const url = new URL(req.url);
    const taskId = url.searchParams.get("task_id") ?? undefined;
    const db = getDB();
    const [files, myTasks] = await Promise.all([
      db.listFiles({ taskId, limit: 200 }),
      db.listTasks({ assignedAgentId: agent.id, limit: 500 }),
    ]);
    const myTaskIds = new Set(myTasks.map((t) => t.id));
    return json({
      files: files.filter(
        (f) =>
          f.uploaded_by_agent_id === agent.id ||
          (f.task_id !== null && myTaskIds.has(f.task_id)),
      ),
    });
  });
}

export async function POST(req: Request) {
  return withAgent(req, "files:write", async ({ agent }) => {
    const body = await parseJsonBody<Record<string, unknown>>(req);
    const fileName = requireString(body.file_name, "file_name", {
      maxLength: 500,
    });
    const mimeType =
      optionalString(body.mime_type, "mime_type", 200) ??
      "application/octet-stream";
    const sizeRaw = body.size_bytes;
    const sizeBytes =
      typeof sizeRaw === "number" && Number.isFinite(sizeRaw) && sizeRaw >= 0
        ? Math.floor(sizeRaw)
        : 0;
    const taskId = optionalString(body.task_id, "task_id", 100);
    const externalUrl = optionalString(body.external_url, "external_url", 2000);
    const storagePath = optionalString(body.storage_path, "storage_path", 2000);
    const expiresAt = optionalString(body.expires_at, "expires_at", 100);

    if (!externalUrl && !storagePath) {
      return json(
        {
          error: {
            code: "invalid_field",
            message:
              'Provide "external_url" (a URL the dashboard can link to) or "storage_path" (a Supabase Storage object path).',
          },
        },
        400,
      );
    }
    if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
      return json(
        {
          error: {
            code: "invalid_field",
            message: "external_url must be an http(s) URL.",
          },
        },
        400,
      );
    }

    const file = await registerFileService(getDB(), {
      task_id: taskId,
      uploaded_by_agent_id: agent.id,
      storage_path: storagePath ?? externalUrl!,
      file_name: fileName,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      public_url: externalUrl,
      expires_at: expiresAt,
    });
    return json({ file }, 201);
  });
}
