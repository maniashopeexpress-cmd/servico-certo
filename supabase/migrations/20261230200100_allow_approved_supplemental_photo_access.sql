-- Extend the private photo read policy to approved supplemental photos.
drop policy if exists "Service request photos read own admin or eligible professionals" on storage.objects;
create policy "Service request photos read own admin or eligible professionals"
on storage.objects for select to authenticated
using (
 bucket_id='service-request-photos'
 and (
   (storage.foldername(name))[1] = auth.uid()::text
   or private.is_admin()
   or exists (
     select 1 from public.service_requests sr
     where private.professional_can_view_request_photos(sr.id)
       and (
         sr.photo_paths @> array[storage.objects.name]
         or exists (
           select 1 from public.service_request_photo_submissions ps
           where ps.request_id=sr.id and ps.photo_path=storage.objects.name and ps.status='approved'
         )
       )
   )
 )
);

-- Allow removal of an unreviewed supplemental photo while retaining the original
-- removal behavior for photos on requests that are still under initial review.
create or replace function public.client_remove_own_request_photo(p_request_id bigint,p_photo_path text)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_user_id uuid := auth.uid(); v_rows integer;
begin
 if v_user_id is null then raise exception 'É necessário entrar na conta.'; end if;
 if p_photo_path is null or length(p_photo_path)=0 or split_part(p_photo_path,'/',1)<>v_user_id::text then
   raise exception 'Foto inválida.';
 end if;
 update public.service_requests set photo_paths=array_remove(photo_paths,p_photo_path)
 where id=p_request_id and client_id=v_user_id and status in ('pending_review','needs_changes')
   and p_photo_path=any(coalesce(photo_paths,array[]::text[]));
 get diagnostics v_rows=row_count;
 if v_rows=1 then return true; end if;
 delete from public.service_request_photo_submissions
 where request_id=p_request_id and client_id=v_user_id and photo_path=p_photo_path and status='pending_review';
 get diagnostics v_rows=row_count;
 return v_rows=1;
end;
$function$;
revoke all on function public.client_remove_own_request_photo(bigint,text) from public,anon;
grant execute on function public.client_remove_own_request_photo(bigint,text) to authenticated;
