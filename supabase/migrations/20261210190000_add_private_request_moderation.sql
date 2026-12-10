-- Every customer request enters private moderation before becoming visible to professionals.
alter table public.service_requests
  alter column status set default 'pending_review';
alter table public.service_requests
  drop constraint if exists service_requests_status_check;
alter table public.service_requests
  add constraint service_requests_status_check
  check (status in ('pending_review','open','in_progress','completed','cancelled','rejected','archived','reserved','needs_changes'));

drop policy if exists "Clients can update own requests" on public.service_requests;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
alter table private.admin_users enable row level security;
revoke all on private.admin_users from public, anon, authenticated;

create table if not exists private.request_moderation_log (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.service_requests(id) on delete cascade,
  admin_id uuid not null references auth.users(id),
  action text not null check (action in ('publish','reject','archive','reserve','request_changes')),
  reason text,
  created_at timestamptz not null default now()
);
alter table private.request_moderation_log enable row level security;
revoke all on private.request_moderation_log from public, anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from private.admin_users a where a.user_id = (select auth.uid())
  );
$function$;
revoke all on function private.is_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

create policy "Admins can view all service requests"
on public.service_requests for select to authenticated
using (private.is_admin());

create policy "Admins can update service requests"
on public.service_requests for update to authenticated
using (private.is_admin())
with check (private.is_admin());

create or replace function public.admin_moderate_service_request(
  p_request_id bigint,
  p_action text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status text;
begin
  if not private.is_admin() then
    raise exception 'Acesso administrativo não autorizado';
  end if;

  v_status := case p_action
    when 'publish' then 'open'
    when 'reject' then 'rejected'
    when 'archive' then 'archived'
    when 'reserve' then 'reserved'
    when 'request_changes' then 'needs_changes'
    else null
  end;
  if v_status is null then
    raise exception 'Ação de moderação inválida';
  end if;

  update public.service_requests
  set status = v_status, updated_at = now()
  where id = p_request_id and status in ('pending_review','needs_changes','open');
  if not found then
    raise exception 'Solicitação não encontrada ou não pode receber esta ação';
  end if;

  insert into private.request_moderation_log(request_id, admin_id, action, reason)
  values (p_request_id, (select auth.uid()), p_action, nullif(trim(p_reason), ''));
end;
$function$;
revoke all on function public.admin_moderate_service_request(bigint,text,text) from public, anon;
grant execute on function public.admin_moderate_service_request(bigint,text,text) to authenticated;
