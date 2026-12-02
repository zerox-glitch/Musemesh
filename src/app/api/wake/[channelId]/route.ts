// PUBLIC doorbell endpoint. No auth, no content, no secrets.
// Returns only { pending, version }. Safe for unauthenticated hook scripts.

import { ensureSeed, getDB } from "@/lib/db";
import { clientIp, errorResponse, handleApiError } from "@/lib/auth/agent-auth";
import { rateLimit } from "@/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ channelId: string }> },
) {
  const { channelId } = await ctx.params;

  const limit = rateLimit(`wake:${clientIp(req)}:${channelId}`, 60, 60_000);
  if (!limit.ok) {
    return errorResponse(429, "rate_limited", "Too many requests.", {
      "Retry-After": String(limit.retryAfterSeconds),
      "Cache-Control": "no-store",
    });
  }

  try {
    await ensureSeed();
    const db = getDB();
    const agent = await db.getAgentByWakeChannel(channelId);
    if (!agent) {
      return errorResponse(404, "unknown_channel", "Unknown wake channel.", {
        "Cache-Control": "no-store",
      });
    }

    return Response.json(
      {
        pending: agent.doorbell_pending,
        version: agent.doorbell_version,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (err) {
    return handleApiError(err);
  }
}
