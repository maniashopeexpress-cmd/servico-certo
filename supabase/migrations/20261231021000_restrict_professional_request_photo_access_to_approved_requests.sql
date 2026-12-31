create or replace function private.professional_can_view_request_photos(p_request_id bigint)
returns boolean
language plpgsql
stable
security definer
set search_path=''
as $function$
declare v_uid uuid := auth.uid();
begin
 if v_uid is null then return false; end if;
 return exists (
  select 1 from public.service_requests sr
  where sr.id=p_request_id
    and sr.status in ('open','reserved','in_progress','completed')
    and (
      exists (
       select 1 from public.professional_request_unlocks u
       where u.request_id=sr.id and u.professional_id=v_uid
      )
      or (
       sr.status='open'
       and exists(select 1 from public.profiles p where p.id=v_uid and p.is_active=true and p.account_type in ('professional','both'))
       and exists (
        select 1 from public.professional_private_profiles pp
        join private.cep_geolocations pg on pg.postal_code=regexp_replace(coalesce(pp.postal_code,''),'[^0-9]','','g')
        join private.cep_geolocations rg on rg.postal_code=regexp_replace(coalesce(sr.postal_code,''),'[^0-9]','','g')
        where pp.user_id=v_uid and coalesce(pp.service_radius_km,10) between 1 and 25
         and (6371*2*asin(sqrt(
          power(sin(radians(rg.latitude-pg.latitude)/2),2)
          +cos(radians(pg.latitude))*cos(radians(rg.latitude))
          *power(sin(radians(rg.longitude-pg.longitude)/2),2)
         ))) <= coalesce(pp.service_radius_km,10)
       )
       and exists(select 1 from public.professional_services ps where ps.professional_id=v_uid and ps.category_id=sr.category_id and ps.is_active=true)
       and (
        not exists(select 1 from public.service_request_options sx where sx.request_id=sr.id)
        or exists(
         select 1 from public.service_request_options sx
         join public.professional_service_options px on px.professional_id=v_uid and px.service_option_id=sx.service_option_id
         where sx.request_id=sr.id
        )
       )
      )
    )
 );
end;
$function$;
revoke all on function private.professional_can_view_request_photos(bigint) from public,anon;
grant execute on function private.professional_can_view_request_photos(bigint) to authenticated;