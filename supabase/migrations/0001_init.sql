-- MuseMesh core schema
-- Postgres via Supabase. Apply with: supabase db push (or psql -f in order).

do $$ begin
  create type agent_role as enum ('master', 'specialist');
exception when duplicate_object then null; end $$;

do $$ begin
  create type agent_status as enum ('online', 'idle', 'busy', 'offline', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_status as enum (
    'queued', 'claimed', 'in_progress', 'blocked',
    'needs_approval', 'done', 'failed', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_priority as enum ('low', 'normal', 'high', 'urgent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type approval_status as enum ('pending', 'approved', 'denied');
exception when duplicate_object then null; end $$;

create table if not exists agents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role agent_role not null default 'specialist',
  specialty text not null default '',
  status agent_status not null default 'offline',
  plan_note text not null default '',
  wake_channel_id text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  last_seen_at timestamptz,
  last_inbox_read_at timestamptz,
  doorbell_pending boolean not null default false,
  doorbell_version bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents(id) on delete cascade,
  key_hash text not null unique,
  key_prefix text not null,
  scopes text[] not null default '{}',
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists api_keys_agent_id_idx on api_keys(agent_id);
create index if not exists api_keys_hash_active_idx on api_keys(key_hash) where revoked_at is null;

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instructions text not null default '',
  created_by_agent_id uuid references agents(id) on delete set null,
  assigned_agent_id uuid references agents(id) on delete set null,
  status task_status not null default 'queued',
  priority task_priority not null default 'normal',
  result_summary text,
  result_payload jsonb,
  claim_lease_expires_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists tasks_assignee_status_idx on tasks(assigned_agent_id, status);
create index if not exists tasks_status_priority_idx on tasks(status, priority);
create index if not exists tasks_lease_idx on tasks(claim_lease_expires_at) where status in ('claimed', 'in_progress');

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid,
  from_agent_id uuid references agents(id) on delete set null,
  to_agent_id uuid references agents(id) on delete cascade,
  task_id uuid references tasks(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_to_created_idx on messages(to_agent_id, created_at desc);
create index if not exists messages_thread_idx on messages(thread_id, created_at desc);

create table if not exists shared_memory (
  id uuid primary key default gen_random_uuid(),
  namespace text not null,
  key text not null,
  value text not null default '',
  updated_by_agent_id uuid references agents(id) on delete set null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (namespace, key)
);

create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references tasks(id) on delete set null,
  uploaded_by_agent_id uuid references agents(id) on delete set null,
  storage_path text not null,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  public_url text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists files_task_idx on files(task_id);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  seq bigserial not null unique,
  agent_id uuid references agents(id) on delete set null,
  task_id uuid references tasks(id) on delete set null,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists events_seq_idx on events(seq desc);
create index if not exists events_agent_seq_idx on events(agent_id, seq desc);
create index if not exists events_task_seq_idx on events(task_id, seq desc);

create table if not exists approvals (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references tasks(id) on delete set null,
  requested_by_agent_id uuid references agents(id) on delete set null,
  action_description text not null,
  status approval_status not null default 'pending',
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists approvals_status_idx on approvals(status, created_at desc);

-- Keep updated_at honest on tasks even if a client forgets.
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists tasks_set_updated_at on tasks;
create trigger tasks_set_updated_at
  before update on tasks
  for each row execute function set_updated_at();
