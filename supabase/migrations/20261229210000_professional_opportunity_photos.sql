-- Allow eligible professionals to view request photos without exposing client contact data.
create or replace function private.professional_can_view_request_photos(p_request_id bigint)
returns boolean
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  return exists (
    select 1
    from public.service_requests sr
    where sr.id = p_request_id
      and (
        exists (
          select 1
          from public.professional_request_unlocks u
          where u.request_id = sr.id
            and u.professional_id = v_uid
        )
        or (
          sr.status = 'open'
          and exists (
            select 1
            from public.profiles p
            where p.id = v_uid
              and p.is_active = true
              and p.account_type in ('professional', 'both')
          )
          and exists (
            select 1
            from public.professional_private_profiles pp
            join private.cep_geolocations pg
              on pg.postal_code = regexp_replace(coalesce(pp.postal_code, ''), '[^0-9]', '', 'g')
            join private.cep_geolocations rg
              on rg.postal_code = regexp_replace(coalesce(sr.postal_code, ''), '[^0-9]', '', 'g')
            where pp.user_id = v_uid
              and coalesce(pp.service_radius_km, 10) between 1 and 25
              and (6371 * 2 * asin(sqrt(
                power(sin(radians(rg.latitude - pg.latitude) / 2), 2) +
                cos(radians(pg.latitude)) * cos(radians(rg.latitude)) *
                power(sin(radians(rg.longitude - pg.longitude) / 2), 2)
              ))) <= coalesce(pp.service_radius_km, 10)
          )
          and exists (
            select 1
            from public.professional_services ps
            where ps.professional_id = v_uid
              and ps.category_id = sr.category_id
              and ps.is_active = true
          )
          and (
            not exists (
              select 1 from public.service_request_options sx
              where sx.request_id = sr.id
            )
            or exists (
              select 1
              from public.service_request_options sx
              join public.professional_service_options px
                on px.professional_id = v_uid
               and px.service_option_id = sx.service_option_id
              where sx.request_id = sr.id
            )
          )
        )
      )
  );
end;
$function$;

revoke all on function private.professional_can_view_request_photos(bigint) from public;
revoke all on function private.professional_can_view_request_photos(bigint) from anon;
grant execute on function private.professional_can_view_request_photos(bigint) to authenticated;

create or replace function public.professional_list_available_requests_v2()
returns table(
  request_id bigint, title text, description text, category_name text,
  neighborhood_name text, postal_code text, created_at timestamptz,
  distance_km numeric, selected_services text[], is_unlocked boolean,
  client_phone text, client_email text, client_street text,
  client_address_number text, client_address_complement text,
  client_neighborhood text, client_city text, client_state text,
  request_status text, photo_paths text[]
)
language plpgsql
security definer
set search_path to ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Entre na sua conta para ver oportunidades.'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.is_active = true
      and p.account_type in ('professional', 'both')
  ) then raise exception 'Conclua seu cadastro profissional para acessar oportunidades.'; end if;

  return query
  select sr.id, sr.title, sr.description, sc.name, n.name, sr.postal_code, sr.created_at,
    case when pg.latitude is not null and rg.latitude is not null then
      round((6371 * 2 * asin(sqrt(
        power(sin(radians(rg.latitude - pg.latitude) / 2), 2) +
        cos(radians(pg.latitude)) * cos(radians(rg.latitude)) *
        power(sin(radians(rg.longitude - pg.longitude) / 2), 2)
      )))::numeric, 1)
    else null end,
    coalesce(array_agg(distinct so.name) filter (where so.name is not null), '{}'::text[]),
    (u.id is not null),
    case when u.id is not null then sr.client_phone
      else case when length(regexp_replace(coalesce(sr.client_phone, ''), '[^0-9]', '', 'g')) >= 10
        then '(' || substring(regexp_replace(sr.client_phone, '[^0-9]', '', 'g'), 1, 2) || ') ' ||
          substring(regexp_replace(sr.client_phone, '[^0-9]', '', 'g'), 3, 4) || ' ••••'
        else '••••••••••' end end,
    case when u.id is not null then sr.client_email
      else case when position('@' in coalesce(sr.client_email, '')) > 1 then
        left(split_part(sr.client_email, '@', 1), 2) ||
        repeat('•', greatest(length(split_part(sr.client_email, '@', 1)) - 4, 2)) ||
        right(split_part(sr.client_email, '@', 1), 2) || '@' || split_part(sr.client_email, '@', 2)
        else '••••••••' end end,
    coalesce(pd.street, cd.street),
    case when u.id is not null then coalesce(pd.address_number, cd.address_number) else '•••' end,
    case when u.id is not null then coalesce(pd.address_complement, cd.address_complement)
      else case when coalesce(pd.address_complement, cd.address_complement) is not null then '•••' else null end end,
    coalesce(pd.neighborhood, cd.neighborhood, n.name),
    coalesce(pd.city, cd.city, 'São Paulo'),
    coalesce(pd.state, cd.state, 'SP'),
    sr.status,
    coalesce(sr.photo_paths, array[]::text[])
  from public.service_requests sr
  join public.service_categories sc on sc.id = sr.category_id
  left join public.neighborhoods n on n.id = sr.neighborhood_id
  left join public.service_request_options sro on sro.request_id = sr.id
  left join public.service_options so on so.id = sro.service_option_id
  left join public.professional_request_unlocks u on u.request_id = sr.id and u.professional_id = v_uid
  left join public.professional_private_profiles pp on pp.user_id = v_uid
  left join private.cep_geolocations pg on pg.postal_code = regexp_replace(coalesce(pp.postal_code, ''), '[^0-9]', '', 'g')
  left join private.cep_geolocations rg on rg.postal_code = regexp_replace(coalesce(sr.postal_code, ''), '[^0-9]', '', 'g')
  left join private.service_request_private_details pd on pd.request_id = sr.id
  left join private.client_private_details cd on cd.user_id = sr.client_id
  where (
    sr.status = 'open'
    and pp.user_id is not null
    and pg.latitude is not null and rg.latitude is not null
    and coalesce(pp.service_radius_km, 10) between 1 and 25
    and (6371 * 2 * asin(sqrt(
      power(sin(radians(rg.latitude - pg.latitude) / 2), 2) +
      cos(radians(pg.latitude)) * cos(radians(rg.latitude)) *
      power(sin(radians(sr.postal_code::text) / 2), 2) * 0
      + power(sin(radians(rg.longitude - pg.longitude) / 2), 2)
    ))) <= coalesce(pp.service_radius_km, 10)
    and exists (
      select 1 from public.professional_services ps
      where ps.professional_id = v_uid and ps.category_id = sr.category_id and ps.is_active = true
    )
    and (
      not exists (select 1 from public.service_request_options sx where sx.request_id = sr.id)
      or exists (
        select 1 from public.service_request_options sx
        join public.professional_service_options px
          on px.professional_id = v_uid and px.service_option_id = sx.service_option_id
        where sx.request_id = sr.id
      )
    )
  ) or (sr.status = 'client_inactive' and u.id is not null)
  group by sr.id, sc.name, n.name, u.id, pg.latitude, pg.longitude, rg.latitude, rg.longitude,
    pd.street, pd.address_number, pd.address_complement, pd.neighborhood, pd.city, pd.state,
    cd.street, cd.address_number, cd.address_complement, cd.neighborhood, cd.city, cd.state, sr.status,
    sr.photo_paths
  order by sr.created_at desc;
end;
$function$;

revoke all on function public.professional_list_available_requests_v2() from public;
revoke all on function public.professional_list_available_requests_v2() from anon;
grant execute on function public.professional_list_available_requests_v2() to authenticated;

drop policy if exists "Service request photos read own or admin" on storage.objects;
create policy "Service request photos read own admin or eligible professionals"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'service-request-photos'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or private.is_admin()
    or exists (
      select 1
      from public.service_requests sr
      where sr.photo_paths @> array[storage.objects.name]::text[]
        and private.professional_can_view_request_photos(sr.id)
    )
  )
);
