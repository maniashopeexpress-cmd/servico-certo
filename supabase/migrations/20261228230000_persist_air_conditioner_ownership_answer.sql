-- Persist the client's air-conditioner ownership answer independently from service/equipment options.
ALTER TABLE private.service_request_intakes ADD COLUMN IF NOT EXISTS has_air_conditioner boolean;
ALTER TABLE public.service_requests ADD COLUMN IF NOT EXISTS has_air_conditioner boolean;

CREATE OR REPLACE FUNCTION public.client_get_own_request_appliance_status(p_request_id bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_user_id uuid := (SELECT auth.uid()); v_has_air_conditioner boolean;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para consultar esta solicitação.'; END IF;
 SELECT sr.has_air_conditioner INTO v_has_air_conditioner FROM public.service_requests sr WHERE sr.id=p_request_id AND sr.client_id=v_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada.'; END IF;
 RETURN v_has_air_conditioner;
END;
$function$;

CREATE OR REPLACE FUNCTION public.client_update_own_service_request(p_request_id bigint, p_description text, p_service_option_ids bigint[], p_has_air_conditioner boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := (select auth.uid());
  v_category_id bigint;
  v_ids bigint[] := coalesce(p_service_option_ids, '{}'::bigint[]);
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

  select category_id into v_category_id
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
    from (select distinct unnest(v_ids) as id) x
    on conflict do nothing;

    insert into private.client_request_activity(request_id,client_id,action)
    values (p_request_id,v_user_id,'edited');
  end if;

  return v_rows = 1;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_pending_service_request(p_submission_key text, p_category_id bigint, p_neighborhood_id bigint, p_postal_code text, p_city text, p_state text, p_title text, p_description text, p_client_name text, p_client_email text, p_client_phone text, p_service_option_ids bigint[], p_street text, p_address_number text, p_address_complement text, p_address_neighborhood text, p_has_air_conditioner boolean)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id bigint;
  v_postal_code text := regexp_replace(coalesce(p_postal_code,''),'[^0-9]','','g');
begin
  if p_submission_key is null or length(trim(p_submission_key)) < 8 then raise exception 'Chave de envio inválida.'; end if;
  if p_description is null or length(trim(p_description)) < 3 then raise exception 'Descreva o serviço.'; end if;
  if p_client_name is null or length(trim(p_client_name)) < 1 then raise exception 'Informe seu nome.'; end if;
  if p_client_email is null or position('@' in p_client_email)=0 then raise exception 'E-mail inválido.'; end if;
  if nullif(trim(p_client_phone),'') is not null and not public.is_valid_brazilian_phone(p_client_phone) then raise exception 'Telefone inválido.'; end if;
  if not exists(select 1 from public.service_categories where id=p_category_id and is_active and launch_available) then raise exception 'Categoria indisponível.'; end if;
  if length(v_postal_code)<>8 or lower(trim(coalesce(p_city,'')))<>lower('São Paulo') or upper(trim(coalesce(p_state,'')))<>'SP' then raise exception 'CEP fora da área atendida. O Serviço Certo atende exclusivamente a cidade de São Paulo (capital).'; end if;
  if length(trim(coalesce(p_street,''))) < 2 or length(trim(coalesce(p_address_number,''))) < 1 then raise exception 'Informe rua e número do endereço.'; end if;
  if p_neighborhood_id is not null and not exists(select 1 from public.neighborhoods where id=p_neighborhood_id and city_id=1) then raise exception 'Bairro inválido.'; end if;
  if coalesce(cardinality(p_service_option_ids),0)=0 then raise exception 'Selecione ao menos um serviço específico.'; end if;
  if exists(select 1 from unnest(p_service_option_ids) x(id) where not exists(select 1 from public.service_options so where so.id=x.id and so.category_id=p_category_id and so.is_active)) then raise exception 'Um ou mais serviços não pertencem à categoria selecionada.'; end if;
  if (select count(*) from private.service_request_intakes where lower(client_email)=lower(trim(p_client_email)) and created_at>now()-interval '1 hour')>=5 then raise exception 'Limite de solicitações temporariamente atingido para este e-mail.'; end if;

  insert into private.service_request_intakes(
    submission_key,client_name,client_email,client_phone,category_id,neighborhood_id,
    postal_code,city,state,title,description,street,address_number,address_complement,address_neighborhood,has_air_conditioner
  )
  values(
    trim(p_submission_key),trim(p_client_name),lower(trim(p_client_email)),nullif(trim(p_client_phone),''),p_category_id,p_neighborhood_id,
    v_postal_code,'São Paulo','SP',trim(p_title),trim(p_description),trim(p_street),trim(p_address_number),
    nullif(trim(coalesce(p_address_complement,'')),''),nullif(trim(coalesce(p_address_neighborhood,'')),''),p_has_air_conditioner
  )
  on conflict(submission_key) do update set
    client_name=excluded.client_name,client_email=excluded.client_email,client_phone=excluded.client_phone,
    category_id=excluded.category_id,neighborhood_id=excluded.neighborhood_id,postal_code=excluded.postal_code,
    city=excluded.city,state=excluded.state,title=excluded.title,description=excluded.description,
    street=excluded.street,address_number=excluded.address_number,address_complement=excluded.address_complement,
    address_neighborhood=excluded.address_neighborhood,has_air_conditioner=excluded.has_air_conditioner
  returning id into v_id;

  delete from private.service_request_intake_options where intake_id=v_id;
  insert into private.service_request_intake_options(intake_id,service_option_id)
  select v_id,x.id from unnest(p_service_option_ids) x(id)
  on conflict do nothing;
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_service_request(p_submission_key text, p_category_id bigint, p_neighborhood_id bigint, p_title text, p_description text, p_client_name text, p_client_phone text, p_photo_paths text[] DEFAULT '{}'::text[], p_service_option_ids bigint[] DEFAULT '{}'::bigint[])
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id bigint;
  v_email text;
  v_intake record;
begin
  if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
  if p_submission_key is null or length(trim(p_submission_key))<8 then raise exception 'Chave de envio inválida.'; end if;
  if p_description is null or length(trim(p_description))<3 then raise exception 'Descreva o serviço.'; end if;
  if p_client_name is null or length(trim(p_client_name))<1 then raise exception 'Informe seu nome.'; end if;
  if coalesce(cardinality(p_photo_paths),0)>5 then raise exception 'O limite é de 5 fotos por solicitação.'; end if;
  if exists(select 1 from unnest(coalesce(p_photo_paths,'{}'::text[])) as path where split_part(path,'/',1)<>v_user_id::text or split_part(path,'/',2)<>p_submission_key) then raise exception 'Anexo não pertence a esta solicitação.'; end if;
  if nullif(trim(p_client_phone),'') is not null and not public.is_valid_brazilian_phone(p_client_phone) then raise exception 'Telefone inválido. Celular deve ter 9 dígitos começando por 9; telefone fixo deve ter 8 dígitos começando de 2 a 5, com DDD válido.'; end if;
  select email into v_email from auth.users where id=v_user_id;
  if not exists(select 1 from public.profiles where id=v_user_id and account_type in ('client','both')) then raise exception 'O perfil não está habilitado para solicitar serviços.'; end if;
  select * into v_intake from private.service_request_intakes where submission_key=p_submission_key and lower(client_email)=lower(v_email);
  if not found then raise exception 'Não encontramos a validação do CEP desta solicitação. Volte e consulte o CEP novamente.'; end if;
  if length(regexp_replace(coalesce(v_intake.postal_code,''),'[^0-9]','','g'))<>8 or lower(trim(coalesce(v_intake.city,'')))<>lower('São Paulo') or upper(trim(coalesce(v_intake.state,'')))<>'SP' then raise exception 'CEP fora da área atendida. O Serviço Certo atende exclusivamente a cidade de São Paulo (capital).'; end if;
  if v_intake.category_id<>p_category_id then raise exception 'A categoria da solicitação não confere.'; end if;
  if coalesce(cardinality(p_service_option_ids),0)=0 then raise exception 'Selecione ao menos um serviço específico.'; end if;
  if exists(select 1 from unnest(p_service_option_ids) x(id) where not exists(select 1 from public.service_options so where so.id=x.id and so.category_id=p_category_id and so.is_active)) then raise exception 'Um ou mais serviços não pertencem à categoria selecionada.'; end if;

  update public.profiles set full_name=trim(p_client_name),phone=nullif(trim(p_client_phone),''),updated_at=now() where id=v_user_id;

  insert into public.service_requests(client_id,category_id,neighborhood_id,postal_code,title,description,status,submission_key,client_email,client_phone,photo_paths,has_air_conditioner)
  values(v_user_id,p_category_id,null,v_intake.postal_code,trim(p_title),trim(p_description),'pending_review',p_submission_key,v_email,nullif(trim(p_client_phone),''),coalesce(p_photo_paths,'{}'::text[]),v_intake.has_air_conditioner)
  on conflict(submission_key) where submission_key is not null do nothing;

  select id into v_request_id from public.service_requests where submission_key=p_submission_key and client_id=v_user_id;
  if v_request_id is null then raise exception 'Não foi possível confirmar a gravação do pedido.'; end if;

  update public.service_requests set client_email=v_email,client_phone=nullif(trim(p_client_phone),''),photo_paths=coalesce(p_photo_paths,'{}'::text[]),postal_code=v_intake.postal_code,neighborhood_id=null,has_air_conditioner=v_intake.has_air_conditioner where id=v_request_id and client_id=v_user_id;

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

REVOKE ALL ON FUNCTION public.client_get_own_request_appliance_status(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.client_get_own_request_appliance_status(bigint) TO authenticated;
REVOKE ALL ON FUNCTION public.client_update_own_service_request(bigint,text,bigint[],boolean) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.client_update_own_service_request(bigint,text,bigint[],boolean) TO authenticated;
