alter table public.service_requests
  add column if not exists ai_status text not null default 'not_started',
  add column if not exists ai_decision text,
  add column if not exists ai_confidence numeric(5,4),
  add column if not exists ai_reason text,
  add column if not exists ai_model text,
  add column if not exists ai_checked_at timestamptz,
  add column if not exists ai_moderation_categories jsonb not null default '{}'::jsonb;

alter table public.service_request_photo_submissions
  add column if not exists ai_status text not null default 'not_started',
  add column if not exists ai_decision text,
  add column if not exists ai_confidence numeric(5,4),
  add column if not exists ai_reason text,
  add column if not exists ai_model text,
  add column if not exists ai_checked_at timestamptz,
  add column if not exists ai_moderation_categories jsonb not null default '{}'::jsonb;

create index if not exists service_requests_ai_review_idx
  on public.service_requests (ai_status, created_at)
  where ai_status in ('review_required', 'error');

create index if not exists service_request_photo_submissions_ai_review_idx
  on public.service_request_photo_submissions (ai_status, created_at)
  where ai_status in ('review_required', 'error');
