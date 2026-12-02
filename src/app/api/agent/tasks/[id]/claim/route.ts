import { json, withAgent } from "@/lib/api-helpers";
import { getDB } from "@/lib/db";
import { claimTaskService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return withAgent(req, "tasks:write", async ({ agent }) => {
    const task = await claimTaskService(getDB(), id, agent);
    return json({ task });
  });
}
