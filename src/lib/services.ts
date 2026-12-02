// MuseMesh business logic. Route handlers stay thin; every mutation that
// matters writes an event and (where relevant) rings the recipient's doorbell.

import { getDB, MuseMeshDB } from "./db";
import {
  Agent,
  AgentEvent,
  Approval,
  CLAIM_LEASE_MINUTES,
  FileRecord,
  MAX_TASK_ATTEMPTS,
  Message,
  NewTask,
  SharedMemoryEntry,
  Task,
  TaskPriority,
} from "./db/types";
import { ApiError } from "./auth/agent-auth";

const PRIORITIES: TaskPriority[] = ["low", "normal", "high", "urgent"];

export function isPriority(value: unknown): value is TaskPriority {
  return typeof value === "string" && PRIORITIES.includes(value as TaskPriority);
}

/** Lazily requeue expired leases and record events. Call before reads. */
export async function runMaintenance(db: MuseMeshDB = getDB()): Promise<void> {
  const affected = await db.requeueExpiredLeases();
  for (const task of affected) {
    if (task.status === "failed") {
      await db.appendEvent({
        agent_id: task.assigned_agent_id,
        task_id: task.id,
        type: "task_failed",
        payload: { reason: "lease_expired", attempts: task.attempts },
      });
      if (task.assigned_agent_id) {
        await ringDoorbell(db, task.assigned_agent_id);
      }
      if (task.created_by_agent_id) {
        await ringDoorbell(db, task.created_by_agent_id);
      }
    } else {
      await db.appendEvent({
        agent_id: task.assigned_agent_id,
        task_id: task.id,
        type: "task_requeued",
        payload: { reason: "lease_expired", attempts: task.attempts },
      });
      if (task.assigned_agent_id) {
        await ringDoorbell(db, task.assigned_agent_id);
      }
    }
  }
}

/**
 * Ring an agent's doorbell: append a content-free wake event and flip the
 * public flag. The wake endpoint exposes only { pending, version }.
 */
export async function ringDoorbell(
  db: MuseMeshDB,
  agentId: string,
): Promise<AgentEvent> {
  const event = await db.appendEvent({
    agent_id: agentId,
    type: "wake_pending",
    payload: {},
  });
  await db.updateAgent(agentId, {
    doorbell_pending: true,
    doorbell_version: event.seq,
  });
  return event;
}

/**
 * Recompute an agent's doorbell from real state. Called after the agent reads
 * its inbox. Clears `pending` only when nothing is queued/unread.
 */
export async function refreshDoorbell(
  db: MuseMeshDB,
  agentId: string,
): Promise<void> {
  const agent = await db.getAgent(agentId);
  if (!agent) return;
  const queued = await db.countQueuedForAgent(agentId);
  const unread = await db.countUnreadMessages(
    agentId,
    agent.last_inbox_read_at,
  );
  const pending = queued > 0 || unread > 0;
  if (agent.doorbell_pending !== pending) {
    await db.updateAgent(agentId, { doorbell_pending: pending });
  }
}

export async function createTaskService(
  db: MuseMeshDB,
  input: {
    title: string;
    instructions: string;
    priority?: string;
    assigned_agent_id?: string | null;
    specialty?: string | null;
    created_by_agent_id: string | null;
  },
): Promise<Task> {
  const priority = input.priority ?? "normal";
  if (!isPriority(priority)) {
    throw new ApiError(
      400,
      "invalid_priority",
      "priority must be low, normal, high, or urgent.",
    );
  }

  let assignedAgentId = input.assigned_agent_id ?? null;
  if (!assignedAgentId && input.specialty) {
    const agents = await db.listAgents();
    const match = agents.find(
      (a) =>
        a.role === "specialist" &&
        a.specialty.toLowerCase().includes(input.specialty!.toLowerCase()),
    );
    if (!match) {
      throw new ApiError(
        404,
        "no_matching_agent",
        `No specialist matches specialty "${input.specialty}".`,
      );
    }
    assignedAgentId = match.id;
  }
  if (assignedAgentId) {
    const assignee = await db.getAgent(assignedAgentId);
    if (!assignee) {
      throw new ApiError(404, "agent_not_found", "Assigned agent not found.");
    }
  }

  const newTask: NewTask = {
    title: input.title,
    instructions: input.instructions,
    created_by_agent_id: input.created_by_agent_id,
    assigned_agent_id: assignedAgentId,
    priority,
  };
  const task = await db.createTask(newTask);

  await db.appendEvent({
    agent_id: assignedAgentId ?? input.created_by_agent_id,
    task_id: task.id,
    type: "task_created",
    payload: {
      title: task.title,
      priority: task.priority,
      assigned_agent_id: assignedAgentId,
      created_by_agent_id: input.created_by_agent_id,
    },
  });

  if (assignedAgentId) {
    await ringDoorbell(db, assignedAgentId);
  }
  return task;
}

export async function claimTaskService(
  db: MuseMeshDB,
  taskId: string,
  agent: Agent,
): Promise<Task> {
  await runMaintenance(db);
  const result = await db.claimTask(taskId, agent.id, CLAIM_LEASE_MINUTES);
  if (!result.ok) {
    const map = {
      not_found: [404, "task_not_found", "Task not found."],
      not_claimable: [
        409,
        "task_not_claimable",
        "Task is not claimable (already claimed, completed, or cancelled).",
      ],
      forbidden: [
        403,
        "task_assigned_elsewhere",
        "This task is assigned to a different agent.",
      ],
      exhausted: [
        409,
        "attempts_exhausted",
        `Task reached the maximum of ${MAX_TASK_ATTEMPTS} attempts.`,
      ],
    } as const;
    const [status, code, message] = map[result.reason];
    throw new ApiError(status, code, message);
  }

  if (result.alreadyHeld) {
    return result.task;
  }

  await db.appendEvent({
    agent_id: agent.id,
    task_id: result.task.id,
    type: "task_claimed",
    payload: {
      attempts: result.task.attempts,
      lease_expires_at: result.task.claim_lease_expires_at,
    },
  });
  await db.updateAgent(agent.id, { status: "busy" });
  await refreshDoorbell(db, agent.id);
  return result.task;
}

export async function progressTaskService(
  db: MuseMeshDB,
  task: Task,
  agent: Agent,
  input: { status: string; message?: string | null },
): Promise<Task> {
  const allowed = ["in_progress", "blocked", "needs_approval"];
  if (!allowed.includes(input.status)) {
    throw new ApiError(
      400,
      "invalid_status",
      `status must be one of: ${allowed.join(", ")}.`,
    );
  }
  if (task.assigned_agent_id !== agent.id) {
    throw new ApiError(
      403,
      "not_task_owner",
      "Only the agent that claimed this task can update progress.",
    );
  }
  if (!["claimed", "in_progress", "blocked", "needs_approval"].includes(task.status)) {
    throw new ApiError(
      409,
      "task_not_active",
      `Task is ${task.status}; progress can only be posted on an active task.`,
    );
  }

  const updated = await db.updateTask(task.id, {
    status: input.status as Task["status"],
    claim_lease_expires_at:
      input.status === "in_progress"
        ? new Date(Date.now() + CLAIM_LEASE_MINUTES * 60_000).toISOString()
        : task.claim_lease_expires_at,
  });

  await db.appendEvent({
    agent_id: agent.id,
    task_id: task.id,
    type: "task_progress",
    payload: { status: input.status, message: input.message ?? null },
  });

  if (input.message) {
    await sendMessageService(db, {
      from_agent_id: agent.id,
      to_agent_id: task.created_by_agent_id,
      task_id: task.id,
      body: input.message,
    });
  }
  if (input.status === "blocked" || input.status === "needs_approval") {
    await db.updateAgent(agent.id, { status: "blocked" });
  } else {
    await db.updateAgent(agent.id, { status: "busy" });
  }
  return updated!;
}

export async function completeTaskService(
  db: MuseMeshDB,
  task: Task,
  agent: Agent,
  input: {
    result_summary: string;
    result_payload?: Record<string, unknown> | null;
  },
): Promise<Task> {
  if (task.assigned_agent_id !== agent.id) {
    throw new ApiError(
      403,
      "not_task_owner",
      "Only the agent that claimed this task can complete it.",
    );
  }
  if (["done", "failed", "cancelled"].includes(task.status)) {
    throw new ApiError(
      409,
      "task_not_active",
      `Task is already ${task.status}.`,
    );
  }

  const now = new Date().toISOString();
  const updated = await db.updateTask(task.id, {
    status: "done",
    result_summary: input.result_summary,
    result_payload: input.result_payload ?? null,
    claim_lease_expires_at: null,
    completed_at: now,
  });

  await db.appendEvent({
    agent_id: agent.id,
    task_id: task.id,
    type: "task_done",
    payload: { result_summary: input.result_summary },
  });

  if (task.created_by_agent_id) {
    await ringDoorbell(db, task.created_by_agent_id);
  }
  await db.updateAgent(agent.id, { status: "idle" });
  await refreshDoorbell(db, agent.id);
  return updated!;
}

export async function failTaskService(
  db: MuseMeshDB,
  task: Task,
  agent: Agent,
  reason: string,
): Promise<Task> {
  if (task.assigned_agent_id !== agent.id) {
    throw new ApiError(
      403,
      "not_task_owner",
      "Only the agent that claimed this task can fail it.",
    );
  }
  if (["done", "failed", "cancelled"].includes(task.status)) {
    throw new ApiError(
      409,
      "task_not_active",
      `Task is already ${task.status}.`,
    );
  }

  const attempts = task.attempts;
  const exhausted = attempts >= MAX_TASK_ATTEMPTS;
  const updated = await db.updateTask(task.id, {
    status: exhausted ? "failed" : "queued",
    result_summary: `Failed: ${reason}`,
    claim_lease_expires_at: null,
    completed_at: exhausted ? new Date().toISOString() : null,
  });

  await db.appendEvent({
    agent_id: agent.id,
    task_id: task.id,
    type: exhausted ? "task_failed" : "task_requeued",
    payload: { reason, attempts },
  });

  if (exhausted) {
    if (task.created_by_agent_id) {
      await ringDoorbell(db, task.created_by_agent_id);
    }
  } else if (task.assigned_agent_id) {
    await ringDoorbell(db, task.assigned_agent_id);
  }
  await db.updateAgent(agent.id, { status: "idle" });
  return updated!;
}

export async function cancelTaskService(
  db: MuseMeshDB,
  task: Task,
  actorAgentId: string | null,
): Promise<Task> {
  if (["done", "failed", "cancelled"].includes(task.status)) {
    throw new ApiError(
      409,
      "task_not_active",
      `Task is already ${task.status}.`,
    );
  }
  const updated = await db.updateTask(task.id, {
    status: "cancelled",
    claim_lease_expires_at: null,
    completed_at: new Date().toISOString(),
  });
  await db.appendEvent({
    agent_id: actorAgentId,
    task_id: task.id,
    type: "task_cancelled",
    payload: {},
  });
  return updated!;
}

export async function requeueTaskService(
  db: MuseMeshDB,
  task: Task,
  actorAgentId: string | null,
): Promise<Task> {
  if (["done", "cancelled"].includes(task.status)) {
    throw new ApiError(
      409,
      "task_not_active",
      `Task is already ${task.status}.`,
    );
  }
  const updated = await db.updateTask(task.id, {
    status: "queued",
    claim_lease_expires_at: null,
    completed_at: null,
  });
  await db.appendEvent({
    agent_id: actorAgentId,
    task_id: task.id,
    type: "task_requeued",
    payload: { reason: "manual" },
  });
  if (updated?.assigned_agent_id) {
    await ringDoorbell(db, updated.assigned_agent_id);
  }
  return updated!;
}

export async function sendMessageService(
  db: MuseMeshDB,
  input: {
    from_agent_id: string | null;
    to_agent_id: string | null;
    task_id?: string | null;
    thread_id?: string | null;
    body: string;
  },
): Promise<Message> {
  if (input.to_agent_id) {
    const recipient = await db.getAgent(input.to_agent_id);
    if (!recipient) {
      throw new ApiError(404, "agent_not_found", "Recipient agent not found.");
    }
  }
  const message = await db.createMessage({
    from_agent_id: input.from_agent_id,
    to_agent_id: input.to_agent_id,
    task_id: input.task_id ?? null,
    thread_id: input.thread_id ?? null,
    body: input.body,
  });

  await db.appendEvent({
    agent_id: input.to_agent_id ?? input.from_agent_id,
    task_id: input.task_id ?? null,
    type: "message_posted",
    payload: {
      message_id: message.id,
      from_agent_id: input.from_agent_id,
      to_agent_id: input.to_agent_id,
      broadcast: input.to_agent_id === null,
    },
  });

  if (input.to_agent_id) {
    if (input.to_agent_id !== input.from_agent_id) {
      await ringDoorbell(db, input.to_agent_id);
    }
  } else {
    // Broadcast: ring every other agent.
    const agents = await db.listAgents();
    for (const a of agents) {
      if (a.id !== input.from_agent_id) await ringDoorbell(db, a.id);
    }
  }
  return message;
}

export async function upsertMemoryService(
  db: MuseMeshDB,
  input: {
    namespace: string;
    key: string;
    value: string;
    updated_by_agent_id: string | null;
  },
): Promise<SharedMemoryEntry> {
  const entry = await db.upsertMemory(input);
  await db.appendEvent({
    agent_id: input.updated_by_agent_id,
    type: "memory_updated",
    payload: {
      namespace: entry.namespace,
      key: entry.key,
      version: entry.version,
    },
  });
  return entry;
}

export async function registerFileService(
  db: MuseMeshDB,
  input: {
    task_id?: string | null;
    uploaded_by_agent_id: string | null;
    storage_path: string;
    file_name: string;
    mime_type: string;
    size_bytes: number;
    public_url?: string | null;
    expires_at?: string | null;
  },
): Promise<FileRecord> {
  if (input.task_id) {
    const task = await db.getTask(input.task_id);
    if (!task) throw new ApiError(404, "task_not_found", "Task not found.");
  }
  const file = await db.createFile(input);
  await db.appendEvent({
    agent_id: input.uploaded_by_agent_id,
    task_id: input.task_id ?? null,
    type: "file_uploaded",
    payload: {
      file_id: file.id,
      file_name: file.file_name,
      size_bytes: file.size_bytes,
    },
  });
  return file;
}

export async function requestApprovalService(
  db: MuseMeshDB,
  input: {
    task_id: string | null;
    requested_by_agent_id: string | null;
    action_description: string;
  },
): Promise<Approval> {
  if (input.task_id) {
    const task = await db.getTask(input.task_id);
    if (!task) throw new ApiError(404, "task_not_found", "Task not found.");
  }
  const approval = await db.createApproval(input);
  await db.appendEvent({
    agent_id: input.requested_by_agent_id,
    task_id: input.task_id,
    type: "approval_requested",
    payload: {
      approval_id: approval.id,
      action_description: approval.action_description,
    },
  });
  return approval;
}

export async function decideApprovalService(
  db: MuseMeshDB,
  id: string,
  decision: "approved" | "denied",
): Promise<Approval> {
  const approval = await db.decideApproval(id, decision);
  if (!approval) {
    throw new ApiError(
      404,
      "approval_not_found",
      "Approval not found or already decided.",
    );
  }
  await db.appendEvent({
    agent_id: approval.requested_by_agent_id,
    task_id: approval.task_id,
    type: "approval_decided",
    payload: { approval_id: approval.id, decision },
  });
  if (approval.requested_by_agent_id) {
    await ringDoorbell(db, approval.requested_by_agent_id);
  }
  return approval;
}