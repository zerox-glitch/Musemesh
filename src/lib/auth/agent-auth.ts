// Agent API authentication/authorization helpers.

import { getDB } from "../db";
import { Agent, ApiKey, Scope } from "../db/types";
import { hashApiKey } from "./keys";
import { rateLimit } from "./rate-limit";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface AgentContext {
  agent: Agent;
  key: ApiKey;
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers },
  );
}

export function handleApiError(err: unknown): Response {
  if (err instanceof ApiError) {
    return errorResponse(err.status, err.code, err.message);
  }
  if (
    err instanceof Error &&
    err.message.startsWith("MuseMesh is not configured")
  ) {
    return errorResponse(
      503,
      "not_configured",
      "MuseMesh is not configured. Set the Supabase environment variables and redeploy.",
    );
  }
  console.error("[musemesh] unexpected API error", err);
  return errorResponse(500, "internal_error", "Internal server error.");
}

export function requireScope(ctx: AgentContext, scope: Scope): void {
  if (!ctx.key.scopes.includes(scope)) {
    throw new ApiError(
      403,
      "insufficient_scope",
      `This API key is missing the required scope: ${scope}.`,
    );
  }
}

/**
 * Authenticate an agent API request:
 * - Bearer key required
 * - SHA-256 hash lookup, revoked keys rejected
 * - per-key rate limit
 * - updates key last_used_at and agent last_seen_at
 */
export async function authenticateAgent(
  req: Request,
): Promise<AgentContext> {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) {
    throw new ApiError(
      401,
      "missing_api_key",
      "Provide your agent API key as: Authorization: Bearer <key>.",
    );
  }

  const db = getDB();
  const keyHash = hashApiKey(match[1].trim());
  const key = await db.findActiveKeyByHash(keyHash);
  if (!key) {
    throw new ApiError(
      401,
      "invalid_api_key",
      "API key is invalid or has been revoked.",
    );
  }

  const limit = rateLimit(`key:${key.id}`, 120, 60_000);
  if (!limit.ok) {
    throw new ApiError(
      429,
      "rate_limited",
      `Rate limit exceeded. Retry in ${limit.retryAfterSeconds}s.`,
    );
  }

  const agent = await db.getAgent(key.agent_id);
  if (!agent) {
    throw new ApiError(401, "invalid_api_key", "API key has no agent.");
  }

  // Fire-and-forget-ish bookkeeping; failures here must not fail the request.
  try {
    await db.touchApiKey(key.id);
    const nextStatus = agent.status === "offline" ? "idle" : agent.status;
    await db.updateAgent(agent.id, {
      last_seen_at: new Date().toISOString(),
      status: nextStatus,
    });
    agent.status = nextStatus;
  } catch (err) {
    console.error("[musemesh] failed to update key/agent usage", err);
  }

  return { agent, key };
}

export async function parseJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
}

export function requireString(
  value: unknown,
  field: string,
  opts: { maxLength?: number; allowEmpty?: boolean } = {},
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, "invalid_field", `"${field}" must be a string.`);
  }
  const trimmed = value.trim();
  if (!opts.allowEmpty && trimmed.length === 0) {
    throw new ApiError(400, "invalid_field", `"${field}" is required.`);
  }
  if (opts.maxLength && trimmed.length > opts.maxLength) {
    throw new ApiError(
      400,
      "invalid_field",
      `"${field}" must be at most ${opts.maxLength} characters.`,
    );
  }
  return trimmed;
}

export function optionalString(
  value: unknown,
  field: string,
  maxLength = 2000,
): string | null {
  if (value === undefined || value === null) return null;
  return requireString(value, field, { maxLength, allowEmpty: true });
}

/** Extract a client identifier for public rate limiting. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0];
    if (first) return first.trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}