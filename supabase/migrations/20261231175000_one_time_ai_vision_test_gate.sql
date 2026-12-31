create table if not exists public.ai_vision_test_gate (
  id smallint primary key check (id = 1),
  claimed_at timestamptz not null default now(),
  request_id bigint,
  mode text,
  model text,
  status text not null default 'claimed',
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  estimated_cost_usd numeric(14,8),
  result jsonb,
  error_message text
);
alter table public.ai_vision_test_gate enable row level security;
revoke all on table public.ai_vision_test_gate from anon, authenticated, public;
grant select, insert, update on table public.ai_vision_test_gate to service_role;