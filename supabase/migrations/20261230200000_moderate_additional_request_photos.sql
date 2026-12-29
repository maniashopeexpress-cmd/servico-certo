-- Supplemental photos are always reviewed before professionals can see them.
create table if not exists public.service_request_photo_submissions (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.service_requests(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  photo_path text not null unique,
  status text not null default 'pending_review' check (status in ('pending_review','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  rejection_reason text
);
create index if not exists service_request_photo_submissions_pending_idx on public.service_request_photo_submissions(status, created_at desc);
create index if not exists service_request_photo_submissions_request_idx on public.service_request_photo_submissions(request_id, status);
alter table public.service_request_photo_submissions enable row level security;
revoke all on public.service_request_photo_submissions from public, anon, authenticated;

create or replace function public.client_add_own_request_photo(p_request_id bigint, p_photo_path text)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_user_id uuid := auth.uid(); v_rows integer; v_existing integer;
begin
  if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
  if p_photo_path is null or length(p_photo_path)=0 or split_part(p_photo_path,'/',1) <> v_user_id::text
     or split_part(p_photo_path,'/',2) <> ('pedido-' || p_request_id::text) then raise exception 'Foto inválida.'; end if;
  select cardinality(coalesce(sr.photo_paths,array[]::text[])) +
    (select count(*) from public.service_request_photo_submissions ps where ps.request_id=sr.id and ps.status in ('pending_review','approved'))
    into v_existing
  from public.service_requests sr where sr.id=p_request_id and sr.client_id=v_user_id
    and sr.status not in ('rejected','archived','cancelled');
  if not found then raise exception 'Esta solicitação não permite adicionar fotos.'; end if;
  if v_existing >= 5 then raise exception 'O limite de 5 fotos por pedido foi atingido.'; end if;
  insert into public.service_request_photo_submissions(request_id,client_id,photo_path) values(p_request_id,v_user_id,p_photo_path)
  on conflict(photo_path) do nothing;
  get diagnostics v_rows=row_count;
  return v_rows=1;
end;
$function$;

create or replace function public.client_list_own_service_requests()
returns table(id bigint,title text,description text,status text,created_at timestamptz,category_name text,neighborhood_name text,photo_paths text[])
language plpgsql stable security definer set search_path to ''
as $function$
declare v_user_id uuid := auth.uid();
begin
 if v_user_id is null then raise exception 'Entre na sua conta para consultar seus pedidos'; end if;
 return query
 select sr.id,sr.title,sr.description,sr.status,sr.created_at,sc.name::text,n.name::text,
   coalesce(sr.photo_paths,array[]::text[]) || coalesce((select array_agg(ps.photo_path order by ps.created_at)
     from public.service_request_photo_submissions ps where ps.request_id=sr.id and ps.client_id=v_user_id
       and ps.status in ('pending_review','approved')),array[]::text[])
 from public.service_requests sr left join public.service_categories sc on sc.id=sr.category_id
 left join public.neighborhoods n on n.id=sr.neighborhood_id
 where sr.client_id=v_user_id order by sr.created_at desc,sr.id desc;
end;
$function$;

create or replace function public.admin_list_pending_request_photos()
returns table(id bigint,request_id bigint,photo_path text,created_at timestamptz,client_name text,category_name text,request_title text)
language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Acesso não autorizado'; end if;
 return query select ps.id,ps.request_id,ps.photo_path,ps.created_at,p.full_name,sc.name,sr.title
 from public.service_request_photo_submissions ps join public.service_requests sr on sr.id=ps.request_id
 left join public.profiles p on p.id=ps.client_id left join public.service_categories sc on sc.id=sr.category_id
 where ps.status='pending_review' order by ps.created_at asc;
end;
$function$;

create or replace function public.admin_moderate_request_photo(p_photo_id bigint,p_action text,p_reason text default null)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_admin uuid := auth.uid(); v_rows integer;
begin
 if v_admin is null or not private.is_admin() then raise exception 'Acesso não autorizado'; end if;
 if p_action not in ('approve','reject') then raise exception 'Ação inválida'; end if;
 update public.service_request_photo_submissions set status=case when p_action='approve' then 'approved' else 'rejected' end,
 reviewed_at=now(),reviewed_by=v_admin,rejection_reason=case when p_action='reject' then nullif(btrim(p_reason),'') else null end
 where id=p_photo_id and status='pending_review';
 get diagnostics v_rows=row_count; return v_rows=1;
end;
$function$;

create or replace function public.professional_list_visible_request_photo_paths(p_request_id bigint)
returns text[] language plpgsql stable security definer set search_path to ''
as $function$
declare v_paths text[];
begin
 if auth.uid() is null then raise exception 'Entre na sua conta para ver fotos.'; end if;
 if not exists (select 1 from public.professional_list_available_requests_v3() o where o.request_id=p_request_id)
 then raise exception 'Esta oportunidade não está disponível para sua conta.'; end if;
 select coalesce(sr.photo_paths,array[]::text[]) || coalesce((select array_agg(ps.photo_path order by ps.created_at)
 from public.service_request_photo_submissions ps where ps.request_id=sr.id and ps.status='approved'),array[]::text[])
 into v_paths from public.service_requests sr where sr.id=p_request_id;
 return coalesce(v_paths,array[]::text[]);
end;
$function$;

revoke all on function public.client_add_own_request_photo(bigint,text) from public,anon;
grant execute on function public.client_add_own_request_photo(bigint,text) to authenticated;
revoke all on function public.client_list_own_service_requests() from public,anon;
grant execute on function public.client_list_own_service_requests() to authenticated;
revoke all on function public.admin_list_pending_request_photos() from public,anon;
grant execute on function public.admin_list_pending_request_photos() to authenticated;
revoke all on function public.admin_moderate_request_photo(bigint,text,text) from public,anon;
grant execute on function public.admin_moderate_request_photo(bigint,text,text) to authenticated;
revoke all on function public.professional_list_visible_request_photo_paths(bigint) from public,anon;
grant execute on function public.professional_list_visible_request_photo_paths(bigint) to authenticated;
