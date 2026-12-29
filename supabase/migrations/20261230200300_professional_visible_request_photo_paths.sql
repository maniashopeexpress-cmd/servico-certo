create or replace function public.professional_list_visible_request_photo_paths(p_request_id bigint)
returns text[] language plpgsql stable security definer set search_path to ''
as $function$
declare v_paths text[];
begin
 if auth.uid() is null then raise exception 'Entre na sua conta para ver fotos.'; end if;
 if not exists (
   select 1 from public.professional_list_available_requests_v3() o
   where o.request_id=p_request_id
 ) then raise exception 'Esta oportunidade não está disponível para sua conta.'; end if;
 select coalesce(sr.photo_paths,array[]::text[]) ||
   coalesce((select array_agg(ps.photo_path order by ps.created_at)
     from public.service_request_photo_submissions ps
     where ps.request_id=sr.id and ps.status='approved'),array[]::text[])
 into v_paths
 from public.service_requests sr where sr.id=p_request_id;
 return coalesce(v_paths,array[]::text[]);
end;
$function$;
revoke all on function public.professional_list_visible_request_photo_paths(bigint) from public,anon;
grant execute on function public.professional_list_visible_request_photo_paths(bigint) to authenticated;
