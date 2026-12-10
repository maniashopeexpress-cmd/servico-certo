create table if not exists private.service_request_intakes (
  id bigint generated always as identity primary key,
  submission_key text not null unique,
  client_name text not null,
  client_email text not null,
  client_phone text,
  category_id bigint not null references public.service_categories(id),
  neighborhood_id bigint not null references public.neighborhoods(id),
  title text not null,
  description text not null,
  created_at timestamptz not null default now()
);
alter table private.service_request_intakes enable row level security;
revoke all on private.service_request_intakes from public, anon, authenticated;

create or replace function public.create_pending_service_request(
 p_submission_key text,p_category_id bigint,p_neighborhood_id bigint,
 p_title text,p_description text,p_client_name text,p_client_email text,p_client_phone text
) returns bigint language plpgsql security definer set search_path=''
as $function$
declare v_id bigint;
begin
 if p_submission_key is null or length(trim(p_submission_key)) < 8 then raise exception 'Chave de envio inválida.'; end if;
 if p_description is null or length(trim(p_description)) < 3 then raise exception 'Descreva o serviço.'; end if;
 if p_client_name is null or length(trim(p_client_name)) < 1 then raise exception 'Informe seu nome.'; end if;
 if p_client_email is null or position('@' in p_client_email)=0 then raise exception 'E-mail inválido.'; end if;
 if not exists(select 1 from public.service_categories where id=p_category_id and is_active and launch_available) then raise exception 'Categoria indisponível.'; end if;
 if not exists(select 1 from public.neighborhoods where id=p_neighborhood_id and city_id=1) then raise exception 'Bairro inválido.'; end if;
 if (select count(*) from private.service_request_intakes where lower(client_email)=lower(trim(p_client_email)) and created_at>now()-interval '1 hour') >= 5 then raise exception 'Limite de solicitações temporariamente atingido para este e-mail.'; end if;
 insert into private.service_request_intakes(submission_key,client_name,client_email,client_phone,category_id,neighborhood_id,title,description)
 values(trim(p_submission_key),trim(p_client_name),lower(trim(p_client_email)),nullif(trim(p_client_phone),''),p_category_id,p_neighborhood_id,trim(p_title),trim(p_description))
 on conflict(submission_key) do update set client_name=excluded.client_name,client_email=excluded.client_email,client_phone=excluded.client_phone,category_id=excluded.category_id,neighborhood_id=excluded.neighborhood_id,title=excluded.title,description=excluded.description
 returning id into v_id;
 return v_id;
end;
$function$;
revoke all on function public.create_pending_service_request(text,bigint,bigint,text,text,text,text,text) from public;
grant execute on function public.create_pending_service_request(text,bigint,bigint,text,text,text,text,text) to anon,authenticated;

create or replace function public.create_service_request(
 p_submission_key text,p_category_id bigint,p_neighborhood_id bigint,p_title text,p_description text,
 p_client_name text,p_client_phone text,p_photo_paths text[] default '{}'::text[]
) returns bigint language plpgsql security definer set search_path=''
as $function$
declare v_user_id uuid:=auth.uid(); v_request_id bigint; v_email text;
begin
 if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
 if p_submission_key is null or length(trim(p_submission_key))<8 then raise exception 'Chave de envio inválida.'; end if;
 if p_description is null or length(trim(p_description))<3 then raise exception 'Descreva o serviço.'; end if;
 if p_client_name is null or length(trim(p_client_name))<1 then raise exception 'Informe seu nome.'; end if;
 if coalesce(cardinality(p_photo_paths),0)>5 then raise exception 'O limite é de 5 fotos por solicitação.'; end if;
 if exists(select 1 from unnest(coalesce(p_photo_paths,'{}'::text[])) as path where split_part(path,'/',1)<>v_user_id::text or split_part(path,'/',2)<>p_submission_key) then raise exception 'Anexo não pertence a esta solicitação.'; end if;
 select email into v_email from auth.users where id=v_user_id;
 if not exists(select 1 from public.profiles where id=v_user_id and account_type in ('client','both')) then raise exception 'O perfil não está habilitado para solicitar serviços.'; end if;
 if not exists(select 1 from public.service_categories where id=p_category_id and is_active and launch_available) then raise exception 'Categoria indisponível.'; end if;
 if not exists(select 1 from public.neighborhoods where id=p_neighborhood_id and city_id=1) then raise exception 'Bairro inválido.'; end if;
 update public.profiles set full_name=trim(p_client_name),phone=nullif(trim(p_client_phone),''),updated_at=now() where id=v_user_id;
 insert into public.service_requests(client_id,category_id,neighborhood_id,title,description,status,submission_key,client_email,client_phone,photo_paths)
 values(v_user_id,p_category_id,p_neighborhood_id,trim(p_title),trim(p_description),'pending_review',p_submission_key,v_email,nullif(trim(p_client_phone),''),coalesce(p_photo_paths,'{}'::text[]))
 on conflict(submission_key) where submission_key is not null do nothing;
 select id into v_request_id from public.service_requests where submission_key=p_submission_key and client_id=v_user_id;
 if v_request_id is null then raise exception 'Não foi possível confirmar a gravação do pedido.'; end if;
 update public.service_requests set client_email=v_email,client_phone=nullif(trim(p_client_phone),''),photo_paths=coalesce(p_photo_paths,'{}'::text[]) where id=v_request_id and client_id=v_user_id;
 delete from private.service_request_intakes where submission_key=p_submission_key and lower(client_email)=lower(v_email);
 return v_request_id;
end;
$function$;
revoke all on function public.create_service_request(text,bigint,bigint,text,text,text,text,text[]) from public,anon;
grant execute on function public.create_service_request(text,bigint,bigint,text,text,text,text,text[]) to authenticated;

drop function if exists public.admin_list_service_requests();
create function public.admin_list_service_requests()
returns table(id bigint,title text,description text,status text,created_at timestamptz,category_name text,neighborhood_name text,client_name text,client_phone text,client_email text,photo_paths text[])
language plpgsql stable security definer set search_path=''
as $function$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Acesso não autorizado'; end if;
 return query
 select sr.id,sr.title,sr.description,sr.status,sr.created_at,sc.name,n.name,p.full_name,coalesce(sr.client_phone,p.phone),coalesce(sr.client_email,u.email),sr.photo_paths
 from public.service_requests sr
 left join public.service_categories sc on sc.id=sr.category_id
 left join public.neighborhoods n on n.id=sr.neighborhood_id
 left join public.profiles p on p.id=sr.client_id
 left join auth.users u on u.id=sr.client_id
 union all
 select -i.id,i.title,i.description,'email_unverified'::text,i.created_at,sc.name,n.name,i.client_name,i.client_phone,i.client_email,'{}'::text[]
 from private.service_request_intakes i
 left join public.service_categories sc on sc.id=i.category_id
 left join public.neighborhoods n on n.id=i.neighborhood_id
 order by 5 desc;
end;
$function$;
revoke all on function public.admin_list_service_requests() from public,anon;
grant execute on function public.admin_list_service_requests() to authenticated;
