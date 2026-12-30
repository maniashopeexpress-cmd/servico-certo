-- Keep an approved request approved when the client opens the editor and saves
-- without changing moderated request content. Real content changes still require review.

create or replace function public.client_update_own_service_request(
  p_request_id bigint,
  p_description text,
  p_service_option_ids bigint[]
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_category_id bigint;
  v_current_description text;
  v_current_ids bigint[];
  v_ids bigint[] := coalesce(p_service_option_ids, '{}'::bigint[]);
  v_new_ids bigint[];
  v_changed boolean;
  v_rows integer;
begin
  if v_user_id is null then
    raise exception 'Entre na sua conta para editar a solicitação.';
  end if;

  if length(trim(coalesce(p_description,''))) < 3 or length(trim(p_description)) > 2000 then
    raise exception 'A descrição deve ter entre 3 e 2.000 caracteres.';
  end if;

  if cardinality(v_ids) = 0 then
    raise exception 'Selecione ao menos um tipo de serviço.';
  end if;

  select category_id, description
    into v_category_id, v_current_description
  from public.service_requests
  where id = p_request_id and client_id = v_user_id
    and status in ('pending_review','needs_changes','open')
  for update;

  if not found then
    return false;
  end if;

  if exists (
    select 1
    from unnest(v_ids) x(id)
    where not exists (
      select 1 from public.service_options so
      where so.id = x.id
        and so.category_id = v_category_id
        and so.is_active = true
    )
  ) then
    raise exception 'Uma ou mais opções não pertencem à categoria principal desta solicitação.';
  end if;

  select coalesce(array_agg(distinct x.id order by x.id), '{}'::bigint[])
    into v_new_ids
  from unnest(v_ids) x(id);

  select coalesce(array_agg(sro.service_option_id order by sro.service_option_id), '{}'::bigint[])
    into v_current_ids
  from public.service_request_options sro
  where sro.request_id = p_request_id;

  v_changed :=
    v_current_description is distinct from trim(p_description)
    or v_current_ids is distinct from v_new_ids;

  if v_changed then
    update public.service_requests
       set description = trim(p_description),
           status = 'pending_review',
           updated_at = now()
     where id = p_request_id and client_id = v_user_id;
    get diagnostics v_rows = row_count;

    if v_rows = 1 then
      delete from public.service_request_options where request_id = p_request_id;
      insert into public.service_request_options(request_id, service_option_id)
      select p_request_id, x.id
      from unnest(v_new_ids) x(id)
      on conflict do nothing;

      insert into private.client_request_activity(request_id,client_id,action)
      values (p_request_id,v_user_id,'edited');
    end if;

    return v_rows = 1;
  end if;

  return true;
end;
$function$;

create or replace function public.client_update_own_service_request(
  p_request_id bigint,
  p_description text,
  p_service_option_ids bigint[],
  p_has_air_conditioner boolean
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_category_id bigint;
  v_current_description text;
  v_current_has_air_conditioner boolean;
  v_current_ids bigint[];
  v_ids bigint[] := coalesce(p_service_option_ids, '{}'::bigint[]);
  v_new_ids bigint[];
  v_changed boolean;
  v_rows integer;
begin
  if v_user_id is null then
    raise exception 'Entre na sua conta para editar a solicitação.';
  end if;

  if length(trim(coalesce(p_description,''))) < 3 or length(trim(p_description)) > 2000 then
    raise exception 'A descrição deve ter entre 3 e 2.000 caracteres.';
  end if;

  if cardinality(v_ids) = 0 then
    raise exception 'Selecione ao menos um tipo de serviço.';
  end if;

  select category_id, description, has_air_conditioner
    into v_category_id, v_current_description, v_current_has_air_conditioner
  from public.service_requests
  where id = p_request_id and client_id = v_user_id
    and status in ('pending_review','needs_changes','open')
  for update;

  if not found then
    return false;
  end if;

  if exists (
    select 1
    from unnest(v_ids) x(id)
    where not exists (
      select 1 from public.service_options so
      where so.id = x.id
        and so.category_id = v_category_id
        and so.is_active = true
    )
  ) then
    raise exception 'Uma ou mais opções não pertencem à categoria principal desta solicitação.';
  end if;

  select coalesce(array_agg(distinct x.id order by x.id), '{}'::bigint[])
    into v_new_ids
  from unnest(v_ids) x(id);

  select coalesce(array_agg(sro.service_option_id order by sro.service_option_id), '{}'::bigint[])
    into v_current_ids
  from public.service_request_options sro
  where sro.request_id = p_request_id;

  v_changed :=
    v_current_description is distinct from trim(p_description)
    or v_current_ids is distinct from v_new_ids
    or v_current_has_air_conditioner is distinct from p_has_air_conditioner;

  if v_changed then
    update public.service_requests
       set description = trim(p_description),
           has_air_conditioner = p_has_air_conditioner,
           status = 'pending_review',
           updated_at = now()
     where id = p_request_id and client_id = v_user_id;
    get diagnostics v_rows = row_count;

    if v_rows = 1 then
      delete from public.service_request_options where request_id = p_request_id;
      insert into public.service_request_options(request_id, service_option_id)
      select p_request_id, x.id
      from unnest(v_new_ids) x(id)
      on conflict do nothing;

      insert into private.client_request_activity(request_id,client_id,action)
      values (p_request_id,v_user_id,'edited');
    end if;

    return v_rows = 1;
  end if;

  return true;
end;
$function$;
