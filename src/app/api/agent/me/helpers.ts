import { getDB } from "@/lib/db";

export async function countQueuedForAgentSafe(agentId: string): Promise<number> {
  try {
    return await getDB().countQueuedForAgent(agentId);
  } catch {
    return 0;
  }
}
