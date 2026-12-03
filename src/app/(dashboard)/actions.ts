"use server";

// Admin-only mutations. Every action re-checks the dashboard session.

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth/session";
import { generateApiKey, hashApiKey, keyDisplayPrefix } from "@/lib/auth/keys";
import { ensureSeed, getDB } from "@/lib/db";
import {
  AgentRole,
  AgentStatus,
  MASTER_SCOPES,
  SPECIALIST_SCOPES,
} from "@/lib/db/types";
import {
  cancelTaskService,
  createTaskService,
  decideApprovalService,
  requeueTaskService,
  runMaintenance,
  sendMessageService,
  upsertMemoryService,
} from "@/lib/services";

async function admin() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  await ensureSeed();
  return session;
}

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function createAgentAction(formData: FormData): Promise<void> {
  await admin();
  const name = str(formData, "name");
  if (!name) return;
  const role = (str(formData, "role") || "specialist") as AgentRole;
  const specialty = str(formData, "specialty");
  const planNote = str(formData, "plan_note");
  const db = getDB();
  const agent = await db.createAgent({
    name,
    role: role === "master" ? "master" : "specialist",
    specialty,
    plan_note: planNote,
  });
  await db.appendEvent({
    agent_id: agent.id,
    type: "agent_created",
    payload: { name: agent.name, role: agent.role },
  });
  revalidatePath("/agents");
  revalidatePath("/");
}

export async function updateAgentAction(formData: FormData): Promise<void> {
  await admin();
  const id = str(formData, "id");
  if (!id) return;
  const db = getDB();
  const status = str(formData, "status") as AgentStatus;
  await db.updateAgent(id, {
    name: str(formData, "name") || undefined,
    specialty: str(formData, "specialty"),
    plan_note: str(formData, "plan_note"),
    status: ["online", "idle", "busy", "offline", "blocked"].includes(status)
      ? status
      : undefined,
  });
  revalidatePath("/agents");
  revalidatePath("/");
}

export async function generateKeyAction(
  agentId: string,
): Promise<{ key?: string; error?: string }> {
  await admin();
  const db = getDB();
  const agent = await db.getAgent(agentId);
  if (!agent) return { error: "Agent not found." };

  const key = generateApiKey();
  await db.createApiKey({
    agent_id: agent.id,
    key_hash: hashApiKey(key),
    key_prefix: keyDisplayPrefix(key),
    scopes: agent.role === "master" ? MASTER_SCOPES : SPECIALIST_SCOPES,
  });
  await db.appendEvent({
    agent_id: agent.id,
    type: "key_created",
    payload: { prefix: keyDisplayPrefix(key) },
  });
  revalidatePath("/agents");
  return { key };
}

export async function revokeKeyAction(keyId: string): Promise<void> {
  await admin();
  const db = getDB();
  const key = await db.revokeApiKey(keyId);
  if (key) {
    await db.appendEvent({
      agent_id: key.agent_id,
      type: "key_revoked",
      payload: { prefix: key.key_prefix },
    });
  }
  revalidatePath("/agents");
}

export async function rotateWakeAction(agentId: string): Promise<void> {
  await admin();
  const db = getDB();
  const agent = await db.rotateWakeChannel(agentId);
  if (agent) {
    await db.appendEvent({
      agent_id: agent.id,
      type: "agent_created",
      payload: { action: "wake_channel_rotated" },
    });
  }
  revalidatePath("/agents");
}

export async function createTaskAction(formData: FormData): Promise<void> {
  await admin();
  const title = str(formData, "title");
  const instructions = str(formData, "instructions");
  if (!title || !instructions) return;
  const assignee = str(formData, "assigned_agent_id");
  const priority = str(formData, "priority") || "normal";
  const db = getDB();
  await createTaskService(db, {
    title,
    instructions,
    priority,
    assigned_agent_id: assignee && assignee !== "open" ? assignee : null,
    created_by_agent_id: null,
  });
  revalidatePath("/tasks");
  revalidatePath("/");
}

export async function cancelTaskAction(taskId: string): Promise<void> {
  await admin();
  const db = getDB();
  await runMaintenance(db);
  const task = await db.getTask(taskId);
  if (!task) return;
  await cancelTaskService(db, task, null);
  revalidatePath("/tasks");
  revalidatePath("/");
}

export async function requeueTaskAction(taskId: string): Promise<void> {
  await admin();
  const db = getDB();
  const task = await db.getTask(taskId);
  if (!task) return;
  await requeueTaskService(db, task, null);
  revalidatePath("/tasks");
  revalidatePath("/");
}

export interface PostMessageState {
  ok: boolean;
  message: string;
}

async function postMessage(formData: FormData): Promise<PostMessageState> {
  await admin();
  const body = str(formData, "body");
  if (!body) {
    return { ok: false, message: "Write a message before sending." };
  }
  const to = str(formData, "to_agent_id");
  const taskId = str(formData, "task_id");
  const broadcast = !to || to === "broadcast";
  await sendMessageService(getDB(), {
    from_agent_id: null,
    to_agent_id: broadcast ? null : to,
    task_id: taskId || null,
    body,
  });
  revalidatePath("/messages");
  revalidatePath("/");
  return {
    ok: true,
    message: broadcast
      ? "Broadcast sent — every agent's doorbell rang."
      : "Message sent — the agent's doorbell rang.",
  };
}

export async function postMessageAction(formData: FormData): Promise<void> {
  await postMessage(formData);
}

export async function postMessageStateAction(
  _previous: PostMessageState,
  formData: FormData,
): Promise<PostMessageState> {
  return postMessage(formData);
}

export async function saveMemoryAction(formData: FormData): Promise<void> {
  await admin();
  const namespace = str(formData, "namespace");
  const key = str(formData, "key");
  const value = str(formData, "value");
  if (!namespace || !key) return;
  await upsertMemoryService(getDB(), {
    namespace,
    key,
    value,
    updated_by_agent_id: null,
  });
  revalidatePath("/memory");
}

export async function decideApprovalAction(
  approvalId: string,
  decision: "approved" | "denied",
): Promise<void> {
  await admin();
  await decideApprovalService(getDB(), approvalId, decision);
  revalidatePath("/approvals");
  revalidatePath("/");
}
