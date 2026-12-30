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
begin
  if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
  if p_submission_key is null or length(trim(p_submission_key))<8 then raise exception 'Chave de envio inválida.'; end if;
  if p_description is null or length(trim(p_description))<3 then raise exception 'Descreva o serviço.'; end if;
  if p_client_name is null or length(trim(p_client_name))<1 then raise exception 'Informe seu nome.'; end if;
  if coalesce(cardinality(p_photo_paths),0)>5 then raise exception 'O limite é de 5 fotos por solicitação.'; end if;
  if exists(select 1 from unnest(coalesce(p_photo_paths,'{}'::text[])) as path where split_part(path,'/',1)<>v_user_id::text or split_part(path,'/',2)<>p_submission_key) then raise exception 'Anexo não pertence a esta solicitação.'; end if;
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

create or replace function public.admin_list_service_requests()
returns table(
  id bigint,
  title text,
  description text,
  status text,
  created_at timestamptz,
  category_name text,
  neighborhood_name text,
  client_name text,
  client_phone text,
  client_email text,
  photo_paths text[]
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Acesso não autorizado';
  end if;

  return query
  select
    sr.id,
    sr.title,
    sr.description,
    sr.status,
    sr.created_at,
    sc.name,
    n.name,
    p.full_name,
    coalesce(sr.client_phone,p.phone),
    coalesce(sr.client_email,u.email),
    sr.photo_paths
  from public.service_requests sr
  left join public.service_categories sc on sc.id=sr.category_id
  left join public.neighborhoods n on n.id=sr.neighborhood_id
  left join public.profiles p on p.id=sr.client_id
  left join auth.users u on u.id=sr.client_id
  order by sr.created_at desc;
end;
$function$;
