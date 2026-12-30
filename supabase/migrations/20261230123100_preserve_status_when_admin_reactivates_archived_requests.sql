alter table public.service_requests
  add column if not exists admin_archived_from_status text;

alter table public.service_requests
  drop constraint if exists service_requests_admin_archived_from_status_check;
alter table public.service_requests
  add constraint service_requests_admin_archived_from_status_check
  check (admin_archived_from_status is null or admin_archived_from_status in
    ('pending_review','needs_changes','open','reserved','in_progress','completed'));

create or replace function public.admin_moderate_service_request(
  p_request_id bigint,
  p_action text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_current_status text;
  v_target_status text;
  v_admin uuid := auth.uid();
begin
  if v_admin is null or not private.is_admin() then
    raise exception 'Acesso administrativo não autorizado';
  end if;

  if p_action = 'archive' then
    select status into v_current_status
    from public.service_requests
    where id = p_request_id
    for update;

    if not found or v_current_status not in
      ('pending_review','needs_changes','open','reserved','in_progress','completed') then
      raise exception 'Solicitação não encontrada ou não pode ser desativada';
    end if;

    update public.service_requests
       set admin_archived_from_status = v_current_status,
           status = 'archived',
           updated_at = now()
     where id = p_request_id;

  elsif p_action = 'restore' then
    select coalesce(admin_archived_from_status, 'pending_review')
      into v_target_status
    from public.service_requests
    where id = p_request_id and status = 'archived'
    for update;

    if not found then
      raise exception 'Somente publicações desativadas pelo administrador podem ser reativadas';
    end if;

    update public.service_requests
       set status = v_target_status,
           admin_archived_from_status = null,
           updated_at = now()
     where id = p_request_id and status = 'archived';

  else
    v_target_status := case p_action
      when 'publish' then 'open'
      when 'reject' then 'rejected'
      when 'reserve' then 'reserved'
      when 'request_changes' then 'needs_changes'
      else null
    end;

    if v_target_status is null then
      raise exception 'Ação de moderação inválida';
    end if;

    update public.service_requests
       set status = v_target_status,
           updated_at = now()
     where id = p_request_id
       and status in ('pending_review','needs_changes','open');

    if not found then
      raise exception 'Solicitação não encontrada ou não pode receber esta ação';
    end if;
  end if;

  insert into private.request_moderation_log(request_id,admin_id,action,reason)
  values (p_request_id,v_admin,p_action,nullif(trim(p_reason),''));
end;
$function$;

revoke all on function public.admin_moderate_service_request(bigint,text,text) from public, anon;
grant execute on function public.admin_moderate_service_request(bigint,text,text) to authenticated;