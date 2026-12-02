// In-memory MuseMeshDB implementation. Used by the test suite and by local
// development when MUSEMESH_DB=memory (no Supabase project required).
// Semantics mirror the Postgres implementation, including atomic claims.

import { randomUUID, randomBytes } from "crypto";
import {
  Agent,
  AgentEvent,
  AgentRole,
  ApiKey,
  Approval,
  ApprovalFilter,
  CLAIM_LEASE_MINUTES,
  EventFilter,
  EventType,
  FileFilter,
  FileRecord,
  MAX_TASK_ATTEMPTS,
  MemoryFilter,
  Message,
  MessageFilter,
  MuseMeshDB,
  NewApproval,
  NewFile,
  NewMessage,
  NewTask,
  Scope,
  SharedMemoryEntry,
  Task,
  TaskFilter,
} from "./types";

export function newId(): string {
  return randomUUID();
}

export function newWakeChannelId(): string {
  // Unguessable, URL-safe, 192 bits of entropy.
  return randomBytes(24).toString("base64url");
}

const PRIORITY_ORDER: Record<string, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export class MemoryDB implements MuseMeshDB {
  agents = new Map<string, Agent>();
  apiKeys = new Map<string, ApiKey>();
  tasks = new Map<string, Task>();
  messages = new Map<string, Message>();
  memory = new Map<string, SharedMemoryEntry>();
  files = new Map<string, FileRecord>();
  events = new Map<string, AgentEvent>();
  approvals = new Map<string, Approval>();
  private seq = 0;

  // ---- agents ----

  async listAgents(): Promise<Agent[]> {
    return [...this.agents.values()].sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );
  }

  async getAgent(id: string): Promise<Agent | null> {
    return this.agents.get(id) ?? null;
  }

  async getAgentByWakeChannel(channelId: string): Promise<Agent | null> {
    for (const agent of this.agents.values()) {
      if (agent.wake_channel_id === channelId) return agent;
    }
    return null;
  }

  async createAgent(input: {
    name: string;
    role: AgentRole;
    specialty?: string;
    plan_note?: string;
  }): Promise<Agent> {
    const agent: Agent = {
      id: newId(),
      name: input.name,
      role: input.role,
      specialty: input.specialty ?? "",
      status: "offline",
      plan_note: input.plan_note ?? "",
      wake_channel_id: newWakeChannelId(),
      last_seen_at: null,
      last_inbox_read_at: null,
      doorbell_pending: false,
      doorbell_version: 0,
      created_at: new Date().toISOString(),
    };
    this.agents.set(agent.id, agent);
    return agent;
  }

  async updateAgent(
    id: string,
    patch: Parameters<MuseMeshDB["updateAgent"]>[1],
  ): Promise<Agent | null> {
    const agent = this.agents.get(id);
    if (!agent) return null;
    Object.assign(agent, patch);
    return agent;
  }

  async rotateWakeChannel(id: string): Promise<Agent | null> {
    const agent = this.agents.get(id);
    if (!agent) return null;
    agent.wake_channel_id = newWakeChannelId();
    agent.doorbell_pending = false;
    return agent;
  }

  // ---- api keys ----

  async createApiKey(input: {
    agent_id: string;
    key_hash: string;
    key_prefix: string;
    scopes: Scope[];
  }): Promise<ApiKey> {
    const key: ApiKey = {
      id: newId(),
      agent_id: input.agent_id,
      key_hash: input.key_hash,
      key_prefix: input.key_prefix,
      scopes: [...input.scopes],
      last_used_at: null,
      revoked_at: null,
      created_at: new Date().toISOString(),
    };
    this.apiKeys.set(key.id, key);
    return key;
  }

  async listApiKeys(agentId?: string): Promise<ApiKey[]> {
    return [...this.apiKeys.values()]
      .filter((k) => !agentId || k.agent_id === agentId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async findActiveKeyByHash(keyHash: string): Promise<ApiKey | null> {
    for (const key of this.apiKeys.values()) {
      if (key.key_hash === keyHash && !key.revoked_at) return key;
    }
    return null;
  }

  async touchApiKey(id: string): Promise<void> {
    const key = this.apiKeys.get(id);
    if (key) key.last_used_at = new Date().toISOString();
  }

  async revokeApiKey(id: string): Promise<ApiKey | null> {
    const key = this.apiKeys.get(id);
    if (!key) return null;
    key.revoked_at = new Date().toISOString();
    return key;
  }

  // ---- tasks ----

  async createTask(input: NewTask): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task = {
      id: newId(),
      title: input.title,
      instructions: input.instructions,
      created_by_agent_id: input.created_by_agent_id,
      assigned_agent_id: input.assigned_agent_id,
      status: "queued",
      priority: input.priority,
      result_summary: null,
      result_payload: null,
      claim_lease_expires_at: null,
      attempts: 0,
      created_at: now,
      updated_at: now,
      completed_at: null,
    };
    this.tasks.set(task.id, task);
    return task;
  }

  async getTask(id: string): Promise<Task | null> {
    return this.tasks.get(id) ?? null;
  }

  async listTasks(filter: TaskFilter = {}): Promise<Task[]> {
    let rows = [...this.tasks.values()];
    if (filter.status?.length) {
      rows = rows.filter((t) => filter.status!.includes(t.status));
    }
    if (filter.assignedAgentId !== undefined) {
      rows = rows.filter((t) => t.assigned_agent_id === filter.assignedAgentId);
    }
    if (filter.priority) {
      rows = rows.filter((t) => t.priority === filter.priority);
    }
    rows.sort((a, b) => {
      const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (p !== 0) return p;
      return b.created_at.localeCompare(a.created_at);
    });
    return rows.slice(0, filter.limit ?? 200);
  }

  async updateTask(
    id: string,
    patch: Parameters<MuseMeshDB["updateTask"]>[1],
  ): Promise<Task | null> {
    const task = this.tasks.get(id);
    if (!task) return null;
    Object.assign(task, patch, { updated_at: new Date().toISOString() });
    return task;
  }

  async claimTask(
    taskId: string,
    agentId: string,
    leaseMinutes: number,
  ): Promise<
    | { ok: true; task: Task; alreadyHeld?: boolean }
    | {
        ok: false;
        reason: "not_found" | "not_claimable" | "forbidden" | "exhausted";
      }
  > {
    const task = this.tasks.get(taskId);
    if (!task) return { ok: false, reason: "not_found" };
    if (task.assigned_agent_id && task.assigned_agent_id !== agentId) {
      return { ok: false, reason: "forbidden" };
    }
    const activeOwnLease =
      (task.status === "claimed" || task.status === "in_progress") &&
      task.assigned_agent_id === agentId &&
      !!task.claim_lease_expires_at &&
      new Date(task.claim_lease_expires_at).getTime() >= Date.now();
    if (activeOwnLease) {
      return { ok: true, task, alreadyHeld: true };
    }
    const leaseExpired =
      !!task.claim_lease_expires_at &&
      new Date(task.claim_lease_expires_at).getTime() < Date.now();
    const claimable =
      task.status === "queued" ||
      ((task.status === "claimed" || task.status === "in_progress") &&
        leaseExpired);
    if (!claimable) return { ok: false, reason: "not_claimable" };
    if (task.attempts >= MAX_TASK_ATTEMPTS) {
      return { ok: false, reason: "exhausted" };
    }
    task.status = "claimed";
    task.attempts += 1;
    task.claim_lease_expires_at = new Date(
      Date.now() + leaseMinutes * 60_000,
    ).toISOString();
    task.updated_at = new Date().toISOString();
    return { ok: true, task };
  }

  async requeueExpiredLeases(now: Date = new Date()): Promise<Task[]> {
    const affected: Task[] = [];
    for (const task of this.tasks.values()) {
      if (
        (task.status === "claimed" || task.status === "in_progress") &&
        task.claim_lease_expires_at &&
        new Date(task.claim_lease_expires_at).getTime() < now.getTime()
      ) {
        if (task.attempts >= MAX_TASK_ATTEMPTS) {
          task.status = "failed";
          task.completed_at = now.toISOString();
          task.result_summary =
            task.result_summary ??
            `Failed: claim lease expired after ${task.attempts} attempts.`;
        } else {
          task.status = "queued";
        }
        task.claim_lease_expires_at = null;
        task.updated_at = now.toISOString();
        affected.push(task);
      }
    }
    return affected;
  }

  // ---- messages ----

  async createMessage(input: NewMessage): Promise<Message> {
    const message: Message = {
      id: newId(),
      thread_id: input.thread_id ?? null,
      from_agent_id: input.from_agent_id,
      to_agent_id: input.to_agent_id,
      task_id: input.task_id ?? null,
      body: input.body,
      created_at: new Date().toISOString(),
    };
    this.messages.set(message.id, message);
    return message;
  }

  async listMessages(filter: MessageFilter = {}): Promise<Message[]> {
    let rows = [...this.messages.values()];
    if (filter.threadId) {
      rows = rows.filter((m) => m.thread_id === filter.threadId);
    }
    if (filter.taskId) {
      rows = rows.filter((m) => m.task_id === filter.taskId);
    }
    if (filter.agentId) {
      rows = rows.filter(
        (m) =>
          m.from_agent_id === filter.agentId ||
          m.to_agent_id === filter.agentId ||
          m.to_agent_id === null,
      );
    }
    if (filter.since) {
      rows = rows.filter((m) => m.created_at > filter.since!);
    }
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return rows.slice(0, filter.limit ?? 200);
  }

  // ---- memory ----

  async upsertMemory(input: {
    namespace: string;
    key: string;
    value: string;
    updated_by_agent_id: string | null;
  }): Promise<SharedMemoryEntry> {
    const mapKey = `${input.namespace}::${input.key}`;
    const existing = this.memory.get(mapKey);
    const now = new Date().toISOString();
    if (existing) {
      existing.value = input.value;
      existing.updated_by_agent_id = input.updated_by_agent_id;
      existing.version += 1;
      existing.updated_at = now;
      return existing;
    }
    const entry: SharedMemoryEntry = {
      id: newId(),
      namespace: input.namespace,
      key: input.key,
      value: input.value,
      updated_by_agent_id: input.updated_by_agent_id,
      version: 1,
      created_at: now,
      updated_at: now,
    };
    this.memory.set(mapKey, entry);
    return entry;
  }

  async getMemory(
    namespace: string,
    key: string,
  ): Promise<SharedMemoryEntry | null> {
    return this.memory.get(`${namespace}::${key}`) ?? null;
  }

  async listMemory(filter: MemoryFilter = {}): Promise<SharedMemoryEntry[]> {
    let rows = [...this.memory.values()];
    if (filter.namespace) {
      rows = rows.filter((m) => m.namespace === filter.namespace);
    }
    if (filter.key) rows = rows.filter((m) => m.key === filter.key);
    rows.sort(
      (a, b) =>
        a.namespace.localeCompare(b.namespace) || a.key.localeCompare(b.key),
    );
    return rows;
  }

  // ---- files ----

  async createFile(input: NewFile): Promise<FileRecord> {
    const file: FileRecord = {
      id: newId(),
      task_id: input.task_id ?? null,
      uploaded_by_agent_id: input.uploaded_by_agent_id,
      storage_path: input.storage_path,
      file_name: input.file_name,
      mime_type: input.mime_type,
      size_bytes: input.size_bytes,
      public_url: input.public_url ?? null,
      expires_at: input.expires_at ?? null,
      created_at: new Date().toISOString(),
    };
    this.files.set(file.id, file);
    return file;
  }

  async listFiles(filter: FileFilter = {}): Promise<FileRecord[]> {
    let rows = [...this.files.values()];
    if (filter.taskId) rows = rows.filter((f) => f.task_id === filter.taskId);
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return rows.slice(0, filter.limit ?? 200);
  }

  // ---- events ----

  async appendEvent(input: {
    agent_id?: string | null;
    task_id?: string | null;
    type: EventType;
    payload?: Record<string, unknown>;
  }): Promise<AgentEvent> {
    this.seq += 1;
    const event: AgentEvent = {
      id: newId(),
      seq: this.seq,
      agent_id: input.agent_id ?? null,
      task_id: input.task_id ?? null,
      type: input.type,
      payload: input.payload ?? {},
      created_at: new Date().toISOString(),
    };
    this.events.set(event.id, event);
    return event;
  }

  async listEvents(filter: EventFilter = {}): Promise<AgentEvent[]> {
    let rows = [...this.events.values()];
    if (filter.agentId) {
      rows = rows.filter(
        (e) => e.agent_id === filter.agentId || e.agent_id === null,
      );
    }
    if (filter.taskId) rows = rows.filter((e) => e.task_id === filter.taskId);
    if (filter.sinceSeq !== undefined) {
      rows = rows.filter((e) => e.seq > filter.sinceSeq!);
    }
    rows.sort((a, b) => b.seq - a.seq);
    return rows.slice(0, filter.limit ?? 200);
  }

  // ---- approvals ----

  async createApproval(input: NewApproval): Promise<Approval> {
    const approval: Approval = {
      id: newId(),
      task_id: input.task_id,
      requested_by_agent_id: input.requested_by_agent_id,
      action_description: input.action_description,
      status: "pending",
      decided_at: null,
      created_at: new Date().toISOString(),
    };
    this.approvals.set(approval.id, approval);
    return approval;
  }

  async getApproval(id: string): Promise<Approval | null> {
    return this.approvals.get(id) ?? null;
  }

  async listApprovals(filter: ApprovalFilter = {}): Promise<Approval[]> {
    let rows = [...this.approvals.values()];
    if (filter.status) rows = rows.filter((a) => a.status === filter.status);
    if (filter.agentId) {
      rows = rows.filter((a) => a.requested_by_agent_id === filter.agentId);
    }
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return rows.slice(0, filter.limit ?? 200);
  }

  async decideApproval(
    id: string,
    decision: "approved" | "denied",
  ): Promise<Approval | null> {
    const approval = this.approvals.get(id);
    if (!approval || approval.status !== "pending") return null;
    approval.status = decision;
    approval.decided_at = new Date().toISOString();
    return approval;
  }

  // ---- doorbell helpers ----

  async countQueuedForAgent(agentId: string): Promise<number> {
    let count = 0;
    for (const task of this.tasks.values()) {
      if (task.assigned_agent_id === agentId && task.status === "queued") {
        count += 1;
      }
    }
    return count;
  }

  async countUnreadMessages(
    agentId: string,
    since: string | null,
  ): Promise<number> {
    const agent = this.agents.get(agentId);
    const sinceTs = since ?? agent?.created_at ?? new Date(0).toISOString();
    let count = 0;
    for (const m of this.messages.values()) {
      if (m.created_at <= sinceTs) continue;
      if (m.from_agent_id === agentId) continue;
      if (m.to_agent_id === agentId || m.to_agent_id === null) count += 1;
    }
    return count;
  }
}

// Keep the lease constant referenced so tree-shaking keeps parity with SQL.
export const DEFAULT_LEASE_MINUTES = CLAIM_LEASE_MINUTES;

// Singleton for local dev / tests.
declare global {
  var __musemeshMemoryDB: MemoryDB | undefined;
}

export function getMemoryDB(): MemoryDB {
  if (!globalThis.__musemeshMemoryDB) {
    globalThis.__musemeshMemoryDB = new MemoryDB();
  }
  return globalThis.__musemeshMemoryDB;
}