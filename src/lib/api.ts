// Thin wrapper for agent API route handlers.

import {
  AgentContext,
  authenticateAgent,
  handleApiError,
  requireScope,
} from "./auth/agent-auth";
import { ensureSeed } from "./db";
import { Scope } from "./db/types";

export async function withAgent(
  req: Request,
  scope: Scope | null,
  handler: (ctx: AgentContext) => Promise<Response>,
): Promise<Response> {
  try {
    await ensureSeed();
    const ctx = await authenticateAgent(req);
    if (scope) requireScope(ctx, scope);
    return await handler(ctx);
  } catch (err) {
    return handleApiError(err);
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}