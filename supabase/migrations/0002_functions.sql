-- Atomic operations used by the agent API.

create or replace function claim_task(
  p_task_id uuid,
  p_agent_id uuid,
  p_lease_minutes integer default 30
) returns jsonb as $$
declare
  t tasks%rowtype;
begin
  select * into t from tasks where id = p_task_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if t.assigned_agent_id is not null and t.assigned_agent_id <> p_agent_id then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  if not (
    t.status = 'queued'
    or (
      t.status in ('claimed', 'in_progress')
      and t.claim_lease_expires_at is not null
      and t.claim_lease_expires_at < now()
    )
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_claimable');
  end if;

  if t.attempts >= 3 then
    return jsonb_build_object('ok', false, 'reason', 'exhausted');
  end if;

  update tasks
     set status = 'claimed',
         attempts = attempts + 1,
         claim_lease_expires_at = now() + make_interval(mins => p_lease_minutes),
         updated_at = now()
   where id = t.id
   returning * into t;

  return jsonb_build_object('ok', true, 'task', to_jsonb(t));
end;
$$ language plpgsql;

create or replace function requeue_expired_leases()
returns setof tasks as $$
  update tasks
     set status = case
                    when attempts >= 3 then 'failed'::task_status
                    else 'queued'::task_status
                  end,
         result_summary = case
                            when attempts >= 3 and result_summary is null
                              then 'Failed: claim lease expired after ' || attempts || ' attempts.'
                            else result_summary
                          end,
         completed_at = case when attempts >= 3 then now() else null end,
         claim_lease_expires_at = null,
         updated_at = now()
   where status in ('claimed', 'in_progress')
     and claim_lease_expires_at is not null
     and claim_lease_expires_at < now()
   returning *;
$$ language sql;

create or replace function upsert_memory(
  p_namespace text,
  p_key text,
  p_value text,
  p_agent_id uuid
) returns shared_memory as $$
  insert into shared_memory (namespace, key, value, updated_by_agent_id)
  values (p_namespace, p_key, p_value, p_agent_id)
  on conflict (namespace, key) do update
    set value = excluded.value,
        updated_by_agent_id = excluded.updated_by_agent_id,
        version = shared_memory.version + 1,
        updated_at = now()
  returning *;
$$ language sql;

create or replace function rotate_wake_channel(p_agent_id uuid)
returns agents as $$
  update agents
     set wake_channel_id = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         doorbell_pending = false
   where id = p_agent_id
   returning *;
$$ language sql;
