-- Seed data: one master, one specialist. No API keys are seeded.
-- Generate keys from the dashboard (Agents & Keys) after first login.

insert into agents (id, name, role, specialty, plan_note)
values
  (
    '00000000-0000-0000-0000-000000000001',
    'Master Muse',
    'master',
    'Coordinator — delegates work to specialist Muses.',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'Video Muse',
    'specialist',
    'Video generation and editing.',
    ''
  )
on conflict (id) do nothing;
