drop function if exists public.client_list_own_service_requests();
create function public.client_list_own_service_requests()
returns table (
 id bigint, title text, description text, status text, created_at timestamptz,
 category_name text, neighborhood_name text, photo_paths text[], latest_admin_adjustment text
)
language plpgsql stable security definer set search_path=''
as $function$
declare v_user_id uuid := auth.uid();
begin
 if v_user_id is null then raise exception 'Entre na sua conta para consultar seus pedidos'; end if;
 return query
 select sr.id,sr.title,sr.description,sr.status,sr.created_at,sc.name::text,n.name::text,
   coalesce(sr.photo_paths,array[]::text[]) ||
   coalesce((select array_agg(ps.photo_path order by ps.created_at)
     from public.service_request_photo_submissions ps
     where ps.request_id=sr.id and ps.client_id=v_user_id
       and ps.status in ('pending_review','approved')),array[]::text[]),
   (select nullif(trim(rml.reason),'') from private.request_moderation_log rml
     where rml.request_id=sr.id and rml.action='request_changes'
     order by rml.created_at desc,rml.id desc limit 1)
 from public.service_requests sr
 left join public.service_categories sc on sc.id=sr.category_id
 left join public.neighborhoods n on n.id=sr.neighborhood_id
 where sr.client_id=v_user_id
 order by sr.created_at desc,sr.id desc;
end;
$function$;
revoke all on function public.client_list_own_service_requests() from public,anon;
grant execute on function public.client_list_own_service_requests() to authenticated;

create or replace function public.admin_list_request_photos(p_request_id bigint)
returns table(photo_path text, moderation_status text)
language plpgsql stable security definer set search_path=''
as $function$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Acesso administrativo não autorizado'; end if;
 if not exists(select 1 from public.service_requests where id=p_request_id) then return; end if;
 return query
 select paths.photo_path, paths.moderation_status
 from (
   select unnest(coalesce(sr.photo_paths,array[]::text[])) as photo_path, 'request'::text as moderation_status, 0 as ord
   from public.service_requests sr where sr.id=p_request_id
   union all
   select ps.photo_path, ps.status::text, 1
   from public.service_request_photo_submissions ps
   where ps.request_id=p_request_id and ps.status in ('pending_review','approved')
 ) paths
 where paths.photo_path is not null and paths.photo_path<>''
 order by paths.ord,paths.photo_path;
end;
$function$;
revoke all on function public.admin_list_request_photos(bigint) from public,anon;
grant execute on function public.admin_list_request_photos(bigint) to authenticated;

drop policy if exists "Admins read service request photos" on storage.objects;
create policy "Admins read service request photos"
on storage.objects for select to authenticated
using (bucket_id='service-request-photos' and private.is_admin());