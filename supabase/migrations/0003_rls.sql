-- Row Level Security.
--
-- Model:
--   * The browser dashboard uses the Supabase Auth `authenticated` role.
--     MuseMesh is single-admin, so authenticated admins get full access.
--   * Agent API routes use the service role key on the server only, AFTER
--     verifying the per-agent API key. The service role bypasses RLS.
--   * The `anon` role has no policies: it cannot read or write any table.
--     Public signups must be disabled in Supabase Auth settings.

alter table agents enable row level security;
alter table api_keys enable row level security;
alter table tasks enable row level security;
alter table messages enable row level security;
alter table shared_memory enable row level security;
alter table files enable row level security;
alter table events enable row level security;
alter table approvals enable row level security;

do $$ begin
  create policy "admin full access" on agents for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on api_keys for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on tasks for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on messages for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on shared_memory for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on files for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on events for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "admin full access" on approvals for all to authenticated using (true) with check (true);
exception when duplicate_object then null; end $$;

-- Private storage bucket for task files (only when Supabase Storage exists).
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public)
    values ('musemesh-files', 'musemesh-files', false)
    on conflict (id) do nothing;
  end if;
end $$;
