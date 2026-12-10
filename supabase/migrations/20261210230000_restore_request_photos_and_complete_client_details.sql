-- Keep service request contact details and private photo attachments available to moderation.
alter table public.service_requests
  add column if not exists client_email text,
  add column if not exists client_phone text,
  add column if not exists photo_paths text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-request-photos', 'service-request-photos', false, 5242880, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Service request photos upload own folder" on storage.objects;
create policy "Service request photos upload own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'service-request-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Service request photos read own or admin" on storage.objects;
create policy "Service request photos read own or admin"
on storage.objects for select to authenticated
using (bucket_id = 'service-request-photos' and ((storage.foldername(name))[1] = (select auth.uid()::text) or private.is_admin()));

drop policy if exists "Service request photos update own folder" on storage.objects;
create policy "Service request photos update own folder"
on storage.objects for update to authenticated
using (bucket_id='service-request-photos' and (storage.foldername(name))[1]=(select auth.uid()::text))
with check (bucket_id='service-request-photos' and (storage.foldername(name))[1]=(select auth.uid()::text));

drop function if exists public.create_service_request(text,bigint,bigint,text,text);
create or replace function public.create_service_request(
  p_submission_key text, p_category_id bigint, p_neighborhood_id bigint,
  p_title text, p_description text, p_client_name text, p_client_phone text,
  p_photo_paths text[] default '{}'::text[]
) returns bigint
language plpgsql security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id bigint;
  v_email text;
begin
  if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
  if p_submission_key is null or length(trim(p_submission_key)) < 8 then raise exception 'Chave de envio inválida.'; end if;
  if p_description is null or length(trim(p_description)) < 3 then raise exception 'Descreva o serviço.'; end if;
  if p_client_name is null or length(trim(p_client_name)) < 1 then raise exception 'Informe seu nome.'; end if;
  if p_client_phone is not null and length(regexp_replace(p_client_phone, '[^0-9]', '', 'g')) > 20 then raise exception 'Telefone inválido.'; end if;
  if coalesce(cardinality(p_photo_paths),0) > 5 then raise exception 'O limite é de 5 fotos por solicitação.'; end if;
  if exists (select 1 from unnest(coalesce(p_photo_paths,'{}'::text[])) as path
             where split_part(path,'/',1) <> v_user_id::text or split_part(path,'/',2) <> p_submission_key)
    then raise exception 'Anexo não pertence a esta solicitação.'; end if;
  select email into v_email from auth.users where id=v_user_id;
  if not exists (select 1 from public.profiles where id=v_user_id and account_type in ('client','both')) then raise exception 'O perfil não está habilitado para solicitar serviços.'; end if;
  if not exists (select 1 from public.service_categories where id=p_category_id and is_active and launch_available) then raise exception 'Categoria indisponível.'; end if;
  if not exists (select 1 from public.neighborhoods where id=p_neighborhood_id and city_id=1) then raise exception 'Bairro inválido.'; end if;
  update public.profiles set full_name=trim(p_client_name), phone=nullif(trim(p_client_phone),''), updated_at=now() where id=v_user_id;
  insert into public.service_requests
    (client_id,category_id,neighborhood_id,title,description,status,submission_key,client_email,client_phone,photo_paths)
  values
    (v_user_id,p_category_id,p_neighborhood_id,trim(p_title),trim(p_description),'pending_review',p_submission_key,v_email,nullif(trim(p_client_phone),''),coalesce(p_photo_paths,'{}'::text[]))
  on conflict (submission_key) where submission_key is not null do nothing;
  select id into v_request_id from public.service_requests where submission_key=p_submission_key and client_id=v_user_id;
  if v_request_id is null then raise exception 'Não foi possível confirmar a gravação do pedido.'; end if;
  update public.service_requests set client_email=v_email, client_phone=nullif(trim(p_client_phone),''), photo_paths=coalesce(p_photo_paths,'{}'::text[]) where id=v_request_id and client_id=v_user_id;
  return v_request_id;
end;
$function$;
revoke all on function public.create_service_request(text,bigint,bigint,text,text,text,text,text[]) from public, anon;
grant execute on function public.create_service_request(text,bigint,bigint,text,text,text,text,text[]) to authenticated;

drop function public.admin_list_service_requests();
create function public.admin_list_service_requests()
returns table(id bigint,title text,description text,status text,created_at timestamptz,category_name text,neighborhood_name text,client_name text,client_phone text,client_email text,photo_paths text[])
language plpgsql stable security definer set search_path = ''
as $function$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Acesso não autorizado'; end if;
 return query
 select sr.id,sr.title,sr.description,sr.status,sr.created_at,sc.name,n.name,p.full_name,
        coalesce(sr.client_phone,p.phone),coalesce(sr.client_email,u.email),sr.photo_paths
 from public.service_requests sr
 left join public.service_categories sc on sc.id=sr.category_id
 left join public.neighborhoods n on n.id=sr.neighborhood_id
 left join public.profiles p on p.id=sr.client_id
 left join auth.users u on u.id=sr.client_id
 order by sr.created_at desc;
end;
$function$;
revoke all on function public.admin_list_service_requests() from public, anon;
grant execute on function public.admin_list_service_requests() to authenticated;
