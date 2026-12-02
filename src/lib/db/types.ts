// Core domain types for MuseMesh. These mirror the Postgres schema in
// supabase/migrations. The repository interface (MuseMeshDB) is implemented by
// a Supabase-backed store (production) and an in-memory store (tests/local dev).

export type AgentRole = "master" | "specialist";
export type AgentStatus = "online" | "idle" | "busy" | "offline" | "blocked";

export type TaskStatus =
  | "queued"
  | "claimed"
  | "in_progress"
  | "blocked"
  | "needs_approval"
  | "done"
  | "failed"
  | "cancelled";

export type TaskPriority = "low" | "normal" | "high" | "urgent";

export type ApprovalStatus = "pending" | "approved" | "denied";

export const SCOPES = [
  "tasks:read",
  "tasks:write",
  "tasks:delegate",
  "messages:read",
  "messages:write",
  "memory:read",
  "memory:write",
  "files:write",
  "approvals:request",
] as const;
export type Scope = (typeof SCOPES)[number];

export const MASTER_SCOPES: Scope[] = [...SCOPES];
export const SPECIALIST_SCOPES: Scope[] = SCOPES.filter(
  (s) => s !== "tasks:delegate",
);

export const MAX_TASK_ATTEMPTS = 3;
export const CLAIM_LEASE_MINUTES = 30;

export interface Agent {
  id: string;
  name: string;
  role: AgentRole;
  specialty: string;
  status: AgentStatus;
  plan_note: string;
  wake_channel_id: string;
  last_seen_at: string | null;
  last_inbox_read_at: string | null;
  doorbell_pending: boolean;
  doorbell_version: number;
  created_at: string;
}

export interface ApiKey {
  id: string;
  agent_id: string;
  key_hash: string;
  key_prefix: string;
  scopes: Scope[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  instructions: string;
  created_by_agent_id: string | null;
  assigned_agent_id: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  result_summary: string | null;
  result_payload: Record<string, unknown> | null;
  claim_lease_expires_at: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface Message {
  id: string;
  thread_id: string | null;
  from_agent_id: string | null; // null = dashboard admin
  to_agent_id: string | null; // null = broadcast
  task_id: string | null;
  body: string;
  created_at: string;
}

export interface SharedMemoryEntry {
  id: string;
  namespace: string;
  key: string;
  value: string;
  updated_by_agent_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface FileRecord {
  id: string;
  task_id: string | null;
  uploaded_by_agent_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  public_url: string | null;
  expires_at: string | null;
  created_at: string;
}

export type EventType =
  | "task_created"
  | "wake_pending"
  | "task_claimed"
  | "task_progress"
  | "task_requeued"
  | "message_posted"
  | "memory_updated"
  | "file_uploaded"
  | "approval_requested"
  | "approval_decided"
  | "task_done"
  | "task_failed"
  | "task_cancelled"
  | "agent_heartbeat"
  | "agent_created"
  | "key_created"
  | "key_revoked";

export interface AgentEvent {
  id: string;
  seq: number;
  agent_id: string | null;
  task_id: string | null;
  type: EventType;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface Approval {
  id: string;
  task_id: string | null;
  requested_by_agent_id: string | null;
  action_description: string;
  status: ApprovalStatus;
  decided_at: string | null;
  created_at: string;
}

// ---- Filters ----

export interface TaskFilter {
  status?: TaskStatus[];
  assignedAgentId?: string | null;
  priority?: TaskPriority;
  limit?: number;
}

export interface MessageFilter {
  threadId?: string;
  taskId?: string;
  agentId?: string; // messages to/from this agent (incl. broadcasts)
  since?: string;
  limit?: number;
}

export interface EventFilter {
  agentId?: string;
  taskId?: string;
  sinceSeq?: number;
  limit?: number;
}

export interface MemoryFilter {
  namespace?: string;
  key?: string;
}

export interface FileFilter {
  taskId?: string;
  limit?: number;
}

export interface ApprovalFilter {
  status?: ApprovalStatus;
  agentId?: string;
  limit?: number;
}

export interface NewTask {
  title: string;
  instructions: string;
  created_by_agent_id: string | null;
  assigned_agent_id: string | null;
  priority: TaskPriority;
}

export interface NewMessage {
  thread_id?: string | null;
  from_agent_id: string | null;
  to_agent_id: string | null;
  task_id?: string | null;
  body: string;
}

export interface NewFile {
  task_id?: string | null;
  uploaded_by_agent_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  public_url?: string | null;
  expires_at?: string | null;
}

export interface NewApproval {
  task_id: string | null;
  requested_by_agent_id: string | null;
  action_description: string;
}

/**
 * Storage contract for MuseMesh. Every mutation that matters writes an event;
 * implementations must keep the events table append-only.
 */
export interface MuseMeshDB {
  // agents
  listAgents(): Promise<Agent[]>;
  getAgent(id: string): Promise<Agent | null>;
  getAgentByWakeChannel(channelId: string): Promise<Agent | null>;
  createAgent(input: {
    name: string;
    role: AgentRole;
    specialty?: string;
    plan_note?: string;
  }): Promise<Agent>;
  updateAgent(
    id: string,
    patch: Partial<
      Pick<
        Agent,
        | "name"
        | "specialty"
        | "status"
        | "plan_note"
        | "last_seen_at"
        | "last_inbox_read_at"
        | "doorbell_pending"
        | "doorbell_version"
      >
    >,
  ): Promise<Agent | null>;
  rotateWakeChannel(id: string): Promise<Agent | null>;

  // api keys
  createApiKey(input: {
    agent_id: string;
    key_hash: string;
    key_prefix: string;
    scopes: Scope[];
  }): Promise<ApiKey>;
  listApiKeys(agentId?: string): Promise<ApiKey[]>;
  findActiveKeyByHash(keyHash: string): Promise<ApiKey | null>;
  touchApiKey(id: string): Promise<void>;
  revokeApiKey(id: string): Promise<ApiKey | null>;

  // tasks
  createTask(input: NewTask): Promise<Task>;
  getTask(id: string): Promise<Task | null>;
  listTasks(filter?: TaskFilter): Promise<Task[]>;
  updateTask(
    id: string,
    patch: Partial<
      Pick<
        Task,
        | "status"
        | "priority"
        | "assigned_agent_id"
        | "result_summary"
        | "result_payload"
        | "claim_lease_expires_at"
        | "attempts"
        | "completed_at"
      >
    >,
  ): Promise<Task | null>;
  /**
   * Atomic claim. Returns the claimed task, or a typed failure:
   * - not_found: no such task
   * - not_claimable: status is not queued (and no expired lease)
   * - forbidden: assigned to a different agent
   * - exhausted: max attempts reached
   */
  claimTask(
    taskId: string,
    agentId: string,
    leaseMinutes: number,
  ): Promise<
    | { ok: true; task: Task; alreadyHeld?: boolean }
    | { ok: false; reason: "not_found" | "not_claimable" | "forbidden" | "exhausted" }
  >;
  /** Requeue tasks whose claim lease expired. Returns affected tasks. */
  requeueExpiredLeases(now?: Date): Promise<Task[]>;

  // messages
  createMessage(input: NewMessage): Promise<Message>;
  listMessages(filter?: MessageFilter): Promise<Message[]>;

  // shared memory
  upsertMemory(input: {
    namespace: string;
    key: string;
    value: string;
    updated_by_agent_id: string | null;
  }): Promise<SharedMemoryEntry>;
  getMemory(namespace: string, key: string): Promise<SharedMemoryEntry | null>;
  listMemory(filter?: MemoryFilter): Promise<SharedMemoryEntry[]>;

  // files
  createFile(input: NewFile): Promise<FileRecord>;
  listFiles(filter?: FileFilter): Promise<FileRecord[]>;

  // events
  appendEvent(input: {
    agent_id?: string | null;
    task_id?: string | null;
    type: EventType;
    payload?: Record<string, unknown>;
  }): Promise<AgentEvent>;
  listEvents(filter?: EventFilter): Promise<AgentEvent[]>;

  // approvals
  createApproval(input: NewApproval): Promise<Approval>;
  getApproval(id: string): Promise<Approval | null>;
  listApprovals(filter?: ApprovalFilter): Promise<Approval[]>;
  decideApproval(
    id: string,
    decision: "approved" | "denied",
  ): Promise<Approval | null>;

  // doorbell helpers
  /** Count queued tasks assigned to an agent (open pool excluded). */
  countQueuedForAgent(agentId: string): Promise<number>;
  /** Count unread messages for an agent since a timestamp (direct + broadcast). */
  countUnreadMessages(agentId: string, since: string | null): Promise<number>;
}