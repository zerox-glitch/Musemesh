// Supabase/Postgres implementation of MuseMeshDB.
// All access uses the service-role client and therefore MUST stay server-side.

import { SupabaseClient } from "@supabase/supabase-js";
import {
  Agent,
  AgentEvent,
  AgentRole,
  ApiKey,
  Approval,
  ApprovalFilter,
  EventFilter,
  EventType,
  FileFilter,
  FileRecord,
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

/* eslint-disable @typescript-eslint/no-explicit-any */

function rowToAgent(r: any): Agent {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    specialty: r.specialty ?? "",
    status: r.status,
    plan_note: r.plan_note ?? "",
    wake_channel_id: r.wake_channel_id,
    last_seen_at: r.last_seen_at,
    last_inbox_read_at: r.last_inbox_read_at,
    doorbell_pending: r.doorbell_pending ?? false,
    doorbell_version: Number(r.doorbell_version ?? 0),
    created_at: r.created_at,
  };
}

function rowToKey(r: any): ApiKey {
  return {
    id: r.id,
    agent_id: r.agent_id,
    key_hash: r.key_hash,
    key_prefix: r.key_prefix,
    scopes: r.scopes ?? [],
    last_used_at: r.last_used_at,
    revoked_at: r.revoked_at,
    created_at: r.created_at,
  };
}

function rowToTask(r: any): Task {
  return {
    id: r.id,
    title: r.title,
    instructions: r.instructions,
    created_by_agent_id: r.created_by_agent_id,
    assigned_agent_id: r.assigned_agent_id,
    status: r.status,
    priority: r.priority,
    result_summary: r.result_summary,
    result_payload: r.result_payload,
    claim_lease_expires_at: r.claim_lease_expires_at,
    attempts: r.attempts ?? 0,
    created_at: r.created_at,
    updated_at: r.updated_at,
    completed_at: r.completed_at,
  };
}

function rowToMessage(r: any): Message {
  return {
    id: r.id,
    thread_id: r.thread_id,
    from_agent_id: r.from_agent_id,
    to_agent_id: r.to_agent_id,
    task_id: r.task_id,
    body: r.body,
    created_at: r.created_at,
  };
}

function rowToMemory(r: any): SharedMemoryEntry {
  return {
    id: r.id,
    namespace: r.namespace,
    key: r.key,
    value: r.value,
    updated_by_agent_id: r.updated_by_agent_id,
    version: r.version ?? 1,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function rowToFile(r: any): FileRecord {
  return {
    id: r.id,
    task_id: r.task_id,
    uploaded_by_agent_id: r.uploaded_by_agent_id,
    storage_path: r.storage_path,
    file_name: r.file_name,
    mime_type: r.mime_type,
    size_bytes: Number(r.size_bytes ?? 0),
    public_url: r.public_url,
    expires_at: r.expires_at,
    created_at: r.created_at,
  };
}

function rowToEvent(r: any): AgentEvent {
  return {
    id: r.id,
    seq: Number(r.seq),
    agent_id: r.agent_id,
    task_id: r.task_id,
    type: r.type,
    payload: r.payload ?? {},
    created_at: r.created_at,
  };
}

function rowToApproval(r: any): Approval {
  return {
    id: r.id,
    task_id: r.task_id,
    requested_by_agent_id: r.requested_by_agent_id,
    action_description: r.action_description,
    status: r.status,
    decided_at: r.decided_at,
    created_at: r.created_at,
  };
}

export class SupabaseDB implements MuseMeshDB {
  constructor(private db: SupabaseClient) {}

  // ---- agents ----

  async listAgents(): Promise<Agent[]> {
    const { data, error } = await this.db
      .from("agents")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToAgent);
  }

  async getAgent(id: string): Promise<Agent | null> {
    const { data, error } = await this.db
      .from("agents")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToAgent(data) : null;
  }

  async getAgentByWakeChannel(channelId: string): Promise<Agent | null> {
    const { data, error } = await this.db
      .from("agents")
      .select("*")
      .eq("wake_channel_id", channelId)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToAgent(data) : null;
  }

  async createAgent(input: {
    name: string;
    role: AgentRole;
    specialty?: string;
    plan_note?: string;
  }): Promise<Agent> {
    const { data, error } = await this.db
      .from("agents")
      .insert({
        name: input.name,
        role: input.role,
        specialty: input.specialty ?? "",
        plan_note: input.plan_note ?? "",
      })
      .select("*")
      .single();
    if (error) throw error;
    return rowToAgent(data);
  }

  async updateAgent(
    id: string,
    patch: Parameters<MuseMeshDB["updateAgent"]>[1],
  ): Promise<Agent | null> {
    const { data, error } = await this.db
      .from("agents")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToAgent(data) : null;
  }

  async rotateWakeChannel(id: string): Promise<Agent | null> {
    const { data, error } = await this.db.rpc("rotate_wake_channel", {
      p_agent_id: id,
    });
    if (error) throw error;
    return data ? rowToAgent(data) : null;
  }

  // ---- api keys ----

  async createApiKey(input: {
    agent_id: string;
    key_hash: string;
    key_prefix: string;
    scopes: Scope[];
  }): Promise<ApiKey> {
    const { data, error } = await this.db
      .from("api_keys")
      .insert(input)
      .select("*")
      .single();
    if (error) throw error;
    return rowToKey(data);
  }

  async listApiKeys(agentId?: string): Promise<ApiKey[]> {
    let q = this.db
      .from("api_keys")
      .select("*")
      .order("created_at", { ascending: false });
    if (agentId) q = q.eq("agent_id", agentId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(rowToKey);
  }

  async findActiveKeyByHash(keyHash: string): Promise<ApiKey | null> {
    const { data, error } = await this.db
      .from("api_keys")
      .select("*")
      .eq("key_hash", keyHash)
      .is("revoked_at", null)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToKey(data) : null;
  }

  async touchApiKey(id: string): Promise<void> {
    const { error } = await this.db
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
  }

  async revokeApiKey(id: string): Promise<ApiKey | null> {
    const { data, error } = await this.db
      .from("api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToKey(data) : null;
  }

  // ---- tasks ----

  async createTask(input: NewTask): Promise<Task> {
    const { data, error } = await this.db
      .from("tasks")
      .insert(input)
      .select("*")
      .single();
    if (error) throw error;
    return rowToTask(data);
  }

  async getTask(id: string): Promise<Task | null> {
    const { data, error } = await this.db
      .from("tasks")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToTask(data) : null;
  }

  async listTasks(filter: TaskFilter = {}): Promise<Task[]> {
    let q = this.db.from("tasks").select("*");
    if (filter.status?.length) q = q.in("status", filter.status);
    if (filter.assignedAgentId !== undefined) {
      q =
        filter.assignedAgentId === null
          ? q.is("assigned_agent_id", null)
          : q.eq("assigned_agent_id", filter.assignedAgentId);
    }
    if (filter.priority) q = q.eq("priority", filter.priority);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(filter.limit ?? 200);
    if (error) throw error;
    const rows = (data ?? []).map(rowToTask);
    const order: Record<string, number> = {
      urgent: 0,
      high: 1,
      normal: 2,
      low: 3,
    };
    rows.sort(
      (a, b) =>
        order[a.priority] - order[b.priority] ||
        b.created_at.localeCompare(a.created_at),
    );
    return rows;
  }

  async updateTask(
    id: string,
    patch: Parameters<MuseMeshDB["updateTask"]>[1],
  ): Promise<Task | null> {
    const { data, error } = await this.db
      .from("tasks")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToTask(data) : null;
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
    const { data, error } = await this.db.rpc("claim_task", {
      p_task_id: taskId,
      p_agent_id: agentId,
      p_lease_minutes: leaseMinutes,
    });
    if (error) throw error;
    if (data?.ok) {
      return {
        ok: true,
        task: rowToTask(data.task),
        alreadyHeld: Boolean(data.already_held),
      };
    }
    return { ok: false, reason: data?.reason ?? "not_claimable" };
  }

  async requeueExpiredLeases(): Promise<Task[]> {
    const { data, error } = await this.db.rpc("requeue_expired_leases");
    if (error) throw error;
    return (data ?? []).map(rowToTask);
  }

  // ---- messages ----

  async createMessage(input: NewMessage): Promise<Message> {
    const { data, error } = await this.db
      .from("messages")
      .insert(input)
      .select("*")
      .single();
    if (error) throw error;
    return rowToMessage(data);
  }

  async listMessages(filter: MessageFilter = {}): Promise<Message[]> {
    let q = this.db.from("messages").select("*");
    if (filter.threadId) q = q.eq("thread_id", filter.threadId);
    if (filter.taskId) q = q.eq("task_id", filter.taskId);
    if (filter.agentId) {
      q = q.or(
        `from_agent_id.eq.${filter.agentId},to_agent_id.eq.${filter.agentId},to_agent_id.is.null`,
      );
    }
    if (filter.since) q = q.gt("created_at", filter.since);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(filter.limit ?? 200);
    if (error) throw error;
    return (data ?? []).map(rowToMessage);
  }

  // ---- memory ----

  async upsertMemory(input: {
    namespace: string;
    key: string;
    value: string;
    updated_by_agent_id: string | null;
  }): Promise<SharedMemoryEntry> {
    const { data, error } = await this.db.rpc("upsert_memory", {
      p_namespace: input.namespace,
      p_key: input.key,
      p_value: input.value,
      p_agent_id: input.updated_by_agent_id,
    });
    if (error) throw error;
    return rowToMemory(data);
  }

  async getMemory(
    namespace: string,
    key: string,
  ): Promise<SharedMemoryEntry | null> {
    const { data, error } = await this.db
      .from("shared_memory")
      .select("*")
      .eq("namespace", namespace)
      .eq("key", key)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToMemory(data) : null;
  }

  async listMemory(filter: MemoryFilter = {}): Promise<SharedMemoryEntry[]> {
    let q = this.db.from("shared_memory").select("*");
    if (filter.namespace) q = q.eq("namespace", filter.namespace);
    if (filter.key) q = q.eq("key", filter.key);
    const { data, error } = await q
      .order("namespace", { ascending: true })
      .order("key", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToMemory);
  }

  // ---- files ----

  async createFile(input: NewFile): Promise<FileRecord> {
    const { data, error } = await this.db
      .from("files")
      .insert(input)
      .select("*")
      .single();
    if (error) throw error;
    return rowToFile(data);
  }

  async listFiles(filter: FileFilter = {}): Promise<FileRecord[]> {
    let q = this.db.from("files").select("*");
    if (filter.taskId) q = q.eq("task_id", filter.taskId);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(filter.limit ?? 200);
    if (error) throw error;
    return (data ?? []).map(rowToFile);
  }

  // ---- events ----

  async appendEvent(input: {
    agent_id?: string | null;
    task_id?: string | null;
    type: EventType;
    payload?: Record<string, unknown>;
  }): Promise<AgentEvent> {
    const { data, error } = await this.db
      .from("events")
      .insert({
        agent_id: input.agent_id ?? null,
        task_id: input.task_id ?? null,
        type: input.type,
        payload: input.payload ?? {},
      })
      .select("*")
      .single();
    if (error) throw error;
    return rowToEvent(data);
  }

  async listEvents(filter: EventFilter = {}): Promise<AgentEvent[]> {
    let q = this.db.from("events").select("*");
    if (filter.agentId) {
      q = q.or(`agent_id.eq.${filter.agentId},agent_id.is.null`);
    }
    if (filter.taskId) q = q.eq("task_id", filter.taskId);
    if (filter.sinceSeq !== undefined) q = q.gt("seq", filter.sinceSeq);
    const { data, error } = await q
      .order("seq", { ascending: false })
      .limit(filter.limit ?? 200);
    if (error) throw error;
    return (data ?? []).map(rowToEvent);
  }

  // ---- approvals ----

  async createApproval(input: NewApproval): Promise<Approval> {
    const { data, error } = await this.db
      .from("approvals")
      .insert(input)
      .select("*")
      .single();
    if (error) throw error;
    return rowToApproval(data);
  }

  async getApproval(id: string): Promise<Approval | null> {
    const { data, error } = await this.db
      .from("approvals")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToApproval(data) : null;
  }

  async listApprovals(filter: ApprovalFilter = {}): Promise<Approval[]> {
    let q = this.db.from("approvals").select("*");
    if (filter.status) q = q.eq("status", filter.status);
    if (filter.agentId) q = q.eq("requested_by_agent_id", filter.agentId);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(filter.limit ?? 200);
    if (error) throw error;
    return (data ?? []).map(rowToApproval);
  }

  async decideApproval(
    id: string,
    decision: "approved" | "denied",
  ): Promise<Approval | null> {
    const { data, error } = await this.db
      .from("approvals")
      .update({ status: decision, decided_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToApproval(data) : null;
  }

  // ---- doorbell helpers ----

  async countQueuedForAgent(agentId: string): Promise<number> {
    const { count, error } = await this.db
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("assigned_agent_id", agentId)
      .eq("status", "queued");
    if (error) throw error;
    return count ?? 0;
  }

  async countUnreadMessages(
    agentId: string,
    since: string | null,
  ): Promise<number> {
    const agent = await this.getAgent(agentId);
    const sinceTs = since ?? agent?.created_at ?? new Date(0).toISOString();
    const { count, error } = await this.db
      .from("messages")
      .select("id", { count: "exact", head: true })
      .gt("created_at", sinceTs)
      .or(`to_agent_id.eq.${agentId},to_agent_id.is.null`)
      .or(`from_agent_id.is.null,from_agent_id.neq.${agentId}`);
    if (error) throw error;
    return count ?? 0;
  }
}