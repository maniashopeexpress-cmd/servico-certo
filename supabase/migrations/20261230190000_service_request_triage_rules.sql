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
  v_description_changed boolean;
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

  select category_id, description into v_category_id, v_current_description
  from public.service_requests
  where id = p_request_id and client_id = v_user_id
    and status in ('pending_review','needs_changes','open')
  for update;
  if not found then return false; end if;

  if exists (
    select 1 from unnest(v_ids) x(id)
    where not exists (
      select 1 from public.service_options so
      where so.id = x.id and so.category_id = v_category_id and so.is_active = true
    )
  ) then
    raise exception 'Uma ou mais opções não pertencem à categoria principal desta solicitação.';
  end if;

  select coalesce(array_agg(distinct x.id order by x.id), '{}'::bigint[]) into v_new_ids
  from unnest(v_ids) x(id);
  select coalesce(array_agg(sro.service_option_id order by sro.service_option_id), '{}'::bigint[])
    into v_current_ids
  from public.service_request_options sro where sro.request_id = p_request_id;

  v_description_changed := v_current_description is distinct from trim(p_description);
  v_changed := v_description_changed or v_current_ids is distinct from v_new_ids;

  if v_changed then
    update public.service_requests
    set description = trim(p_description),
        status = case when v_description_changed then 'pending_review' else status end,
        updated_at = now()
    where id = p_request_id and client_id = v_user_id;
    get diagnostics v_rows = row_count;

    if v_rows = 1 then
      delete from public.service_request_options where request_id = p_request_id;
      insert into public.service_request_options(request_id, service_option_id)
      select p_request_id, x.id from unnest(v_new_ids) x(id) on conflict do nothing;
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
  v_review_changed boolean;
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
  if not found then return false; end if;

  if exists (
    select 1 from unnest(v_ids) x(id)
    where not exists (
      select 1 from public.service_options so
      where so.id = x.id and so.category_id = v_category_id and so.is_active = true
    )
  ) then
    raise exception 'Uma ou mais opções não pertencem à categoria principal desta solicitação.';
  end if;

  select coalesce(array_agg(distinct x.id order by x.id), '{}'::bigint[]) into v_new_ids
  from unnest(v_ids) x(id);
  select coalesce(array_agg(sro.service_option_id order by sro.service_option_id), '{}'::bigint[])
    into v_current_ids
  from public.service_request_options sro where sro.request_id = p_request_id;

  v_review_changed := v_current_description is distinct from trim(p_description)
    or v_current_has_air_conditioner is distinct from p_has_air_conditioner;
  v_changed := v_review_changed or v_current_ids is distinct from v_new_ids;

  if v_changed then
    update public.service_requests
    set description = trim(p_description),
        has_air_conditioner = p_has_air_conditioner,
        status = case when v_review_changed then 'pending_review' else status end,
        updated_at = now()
    where id = p_request_id and client_id = v_user_id;
    get diagnostics v_rows = row_count;

    if v_rows = 1 then
      delete from public.service_request_options where request_id = p_request_id;
      insert into public.service_request_options(request_id, service_option_id)
      select p_request_id, x.id from unnest(v_new_ids) x(id) on conflict do nothing;
      insert into private.client_request_activity(request_id,client_id,action)
      values (p_request_id,v_user_id,'edited');
    end if;
    return v_rows = 1;
  end if;
  return true;
end;
$function$;

create or replace function public.create_service_request(
  p_submission_key text,
  p_category_id bigint,
  p_neighborhood_id bigint,
  p_title text,
  p_description text,
  p_client_name text,
  p_client_phone text,
  p_photo_paths text[] default '{}'::text[],
  p_service_option_ids bigint[] default '{}'::bigint[]
)
returns bigint
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id bigint;
  v_email text;
  v_email_confirmed_at timestamptz;
  v_intake record;
  v_description text := nullif(trim(coalesce(p_description,'')), '');
  v_photo_paths text[] := coalesce(p_photo_paths,'{}'::text[]);
  v_initial_status text;
begin
  if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
  if p_submission_key is null or length(trim(p_submission_key))<8 then raise exception 'Chave de envio inválida.'; end if;
  if v_description is not null and length(v_description)>2000 then raise exception 'A descrição não pode ultrapassar 2.000 caracteres.'; end if;
  if p_client_name is null or length(trim(p_client_name))<1 then raise exception 'Informe seu nome.'; end if;
  if coalesce(cardinality(v_photo_paths),0)>5 then raise exception 'O limite é de 5 fotos por solicitação.'; end if;
  if exists(select 1 from unnest(v_photo_paths) as path where split_part(path,'/',1)<>v_user_id::text or split_part(path,'/',2)<>p_submission_key) then raise exception 'Anexo não pertence a esta solicitação.'; end if;
  if nullif(trim(p_client_phone),'') is not null and not public.is_valid_brazilian_phone(p_client_phone) then raise exception 'Telefone inválido. Celular deve ter 9 dígitos começando por 9; telefone fixo deve ter 8 dígitos começando de 2 a 5, com DDD válido.'; end if;

  select email,email_confirmed_at into v_email,v_email_confirmed_at
  from auth.users where id=v_user_id;
  if v_email is null or v_email_confirmed_at is null then
    raise exception 'Confirme seu e-mail para validar e enviar sua solicitação.';
  end if;

  if not exists(select 1 from public.profiles where id=v_user_id and account_type in ('client','both')) then raise exception 'O perfil não está habilitado para solicitar serviços.'; end if;
  select * into v_intake from private.service_request_intakes where submission_key=p_submission_key and lower(client_email)=lower(v_email);
  if not found then raise exception 'Não encontramos a validação do CEP desta solicitação. Volte e consulte o CEP novamente.'; end if;
  if length(regexp_replace(coalesce(v_intake.postal_code,''),'[^0-9]','','g'))<>8 or lower(trim(coalesce(v_intake.city,'')))<>lower('São Paulo') or upper(trim(coalesce(v_intake.state,'')))<>'SP' then raise exception 'CEP fora da área atendida. O Serviço Certo atende exclusivamente a cidade de São Paulo (capital).'; end if;
  if v_intake.category_id<>p_category_id then raise exception 'A categoria da solicitação não confere.'; end if;
  if coalesce(cardinality(p_service_option_ids),0)=0 then raise exception 'Selecione ao menos um serviço específico.'; end if;
  if exists(select 1 from unnest(p_service_option_ids) x(id) where not exists(select 1 from public.service_options so where so.id=x.id and so.category_id=p_category_id and so.is_active)) then raise exception 'Um ou mais serviços não pertencem à categoria selecionada.'; end if;

  if v_description is null or lower(v_description)=lower('Sem descrição adicional.') then
    v_description := 'Sem descrição adicional.';
  end if;
  v_initial_status := case
    when (v_description = 'Sem descrição adicional.' and cardinality(v_photo_paths)=0) then 'open'
    else 'pending_review'
  end;

  update public.profiles set full_name=trim(p_client_name),phone=nullif(trim(p_client_phone),''),updated_at=now() where id=v_user_id;

  insert into public.service_requests(client_id,category_id,neighborhood_id,postal_code,title,description,status,submission_key,client_email,client_phone,photo_paths,has_air_conditioner)
  values(v_user_id,p_category_id,null,v_intake.postal_code,trim(p_title),v_description,v_initial_status,p_submission_key,v_email,nullif(trim(p_client_phone),''),v_photo_paths,v_intake.has_air_conditioner)
  on conflict(submission_key) where submission_key is not null do nothing;

  select id into v_request_id from public.service_requests where submission_key=p_submission_key and client_id=v_user_id;
  if v_request_id is null then raise exception 'Não foi possível confirmar a gravação do pedido.'; end if;

  update public.service_requests set client_email=v_email,client_phone=nullif(trim(p_client_phone),''),photo_paths=v_photo_paths,postal_code=v_intake.postal_code,neighborhood_id=null,has_air_conditioner=v_intake.has_air_conditioner where id=v_request_id and client_id=v_user_id;

  insert into private.service_request_private_details(
    request_id,client_id,street,address_number,address_complement,neighborhood,city,state,postal_code
  )
  values(
    v_request_id,v_user_id,
    nullif(trim(coalesce(v_intake.street,'')),''),
    nullif(trim(coalesce(v_intake.address_number,'')),''),
    nullif(trim(coalesce(v_intake.address_complement,'')),''),
    nullif(trim(coalesce(v_intake.address_neighborhood,'')),''),
    nullif(trim(coalesce(v_intake.city,'')),''),
    nullif(trim(coalesce(v_intake.state,'')),''),
    nullif(trim(coalesce(v_intake.postal_code,'')),'')
  )
  on conflict(request_id) do update set
    client_id=excluded.client_id,street=excluded.street,address_number=excluded.address_number,
    address_complement=excluded.address_complement,neighborhood=excluded.neighborhood,
    city=excluded.city,state=excluded.state,postal_code=excluded.postal_code;

  delete from public.service_request_options where request_id=v_request_id;
  insert into public.service_request_options(request_id,service_option_id)
  select v_request_id,x.id from unnest(p_service_option_ids) x(id) on conflict do nothing;

  delete from private.service_request_intakes where submission_key=p_submission_key and lower(client_email)=lower(v_email);
  return v_request_id;
end;
$function$;
