create or replace function public.client_list_own_pending_request_photo_paths(p_request_id bigint)
returns text[] language plpgsql stable security definer set search_path to ''
as $function$
declare v_user_id uuid := auth.uid(); v_paths text[];
begin
 if v_user_id is null then raise exception 'Entre na sua conta.'; end if;
 select coalesce(array_agg(ps.photo_path order by ps.created_at),array[]::text[])
 into v_paths from public.service_request_photo_submissions ps
 where ps.request_id=p_request_id and ps.client_id=v_user_id and ps.status='pending_review';
 if not exists(select 1 from public.service_requests sr where sr.id=p_request_id and sr.client_id=v_user_id) then
   raise exception 'Solicitação não encontrada.';
 end if;
 return coalesce(v_paths,array[]::text[]);
end;
$function$;
revoke all on function public.client_list_own_pending_request_photo_paths(bigint) from public,anon;
grant execute on function public.client_list_own_pending_request_photo_paths(bigint) to authenticated;
