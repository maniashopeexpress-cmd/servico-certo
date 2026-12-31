create table if not exists public.service_request_ai_photo_attempts (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.service_requests(id) on delete cascade,
  attempt_number integer not null,
  photo_hashes text[] not null,
  outcome text not null default 'processing' check (outcome in ('processing','compatible','incompatible','uncertain','repeated','error')),
  created_at timestamptz not null default now(),
  unique (request_id, attempt_number)
);
create index if not exists service_request_ai_photo_attempts_request_idx on public.service_request_ai_photo_attempts(request_id, created_at desc);
alter table public.service_request_ai_photo_attempts enable row level security;
revoke all on table public.service_request_ai_photo_attempts from public, anon, authenticated;
grant select, insert, update on table public.service_request_ai_photo_attempts to service_role;
grant usage, select on sequence public.service_request_ai_photo_attempts_id_seq to service_role;

create or replace function public.register_service_request_photo_attempt(p_request_id bigint,p_photo_hashes text[])
returns table(attempt_id bigint,incompatible_count_before integer,repeated_photo boolean)
language plpgsql security definer set search_path = ''
as $function$
declare v_attempt_number integer; v_incompatible_count integer; v_repeated boolean; v_attempt_id bigint;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then raise exception 'Acesso não autorizado'; end if;
  if p_request_id is null or coalesce(cardinality(p_photo_hashes),0)=0 then raise exception 'Solicitação ou hash de foto inválido'; end if;
  perform pg_advisory_xact_lock(p_request_id);
  select count(*) filter(where outcome='incompatible')::integer, coalesce(max(attempt_number),0)+1
    into v_incompatible_count,v_attempt_number
    from public.service_request_ai_photo_attempts where request_id=p_request_id;
  select exists(select 1 from public.service_request_ai_photo_attempts a where a.request_id=p_request_id and a.photo_hashes && p_photo_hashes and a.outcome <> 'error')
    into v_repeated;
  insert into public.service_request_ai_photo_attempts(request_id,attempt_number,photo_hashes,outcome)
    values(p_request_id,v_attempt_number,p_photo_hashes,'processing') returning id into v_attempt_id;
  return query select v_attempt_id,v_incompatible_count,v_repeated;
end;
$function$;
revoke all on function public.register_service_request_photo_attempt(bigint,text[]) from public,anon,authenticated;
grant execute on function public.register_service_request_photo_attempt(bigint,text[]) to service_role;
