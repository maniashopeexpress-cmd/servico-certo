create or replace function public.professional_get_client_first_name(p_request_id bigint)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_parts text[];
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para ver a oportunidade.';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_uid
      and p.is_active = true
      and p.account_type in ('professional', 'both')
  ) then
    raise exception 'Seu cadastro profissional não está ativo.';
  end if;

  if not exists (
    select 1
    from public.service_requests sr
    join public.professional_services ps
      on ps.professional_id = v_uid
     and ps.category_id = sr.category_id
     and ps.is_active = true
    join public.professional_private_profiles pp on pp.user_id = v_uid
    join private.cep_geolocations pg
      on pg.postal_code = regexp_replace(coalesce(pp.postal_code, ''), '[^0-9]', '', 'g')
    join private.cep_geolocations rg
      on rg.postal_code = regexp_replace(coalesce(sr.postal_code, ''), '[^0-9]', '', 'g')
    where sr.id = p_request_id
      and sr.status = 'open'
      and (
        6371 * 2 * asin(sqrt(
          power(sin(radians(rg.latitude - pg.latitude) / 2), 2) +
          cos(radians(pg.latitude)) * cos(radians(rg.latitude)) *
          power(sin(radians(rg.longitude - pg.longitude) / 2), 2)
        ))
      ) <= coalesce(pp.service_radius_km, 10)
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
  ) and not exists (
    select 1
    from public.professional_request_unlocks u
    where u.request_id = p_request_id
      and u.professional_id = v_uid
  ) then
    raise exception 'Esta oportunidade não está disponível para seu perfil ou região.';
  end if;

  select nullif(trim(p.full_name), '') into v_name
  from public.service_requests sr
  left join public.profiles p on p.id = sr.client_id
  where sr.id = p_request_id
    and (
      sr.status = 'open'
      or exists (
        select 1
        from public.professional_request_unlocks u
        where u.request_id = sr.id
          and u.professional_id = v_uid
      )
    );

  if v_name is null then
    return null;
  end if;

  v_parts := regexp_split_to_array(regexp_replace(trim(v_name), '\s+', ' ', 'g'), ' ');
  if cardinality(v_parts) > 1 then
    return v_parts[1] || ' ' || v_parts[cardinality(v_parts)];
  end if;
  return v_parts[1];
end;
$function$;

revoke all on function public.professional_get_client_first_name(bigint) from public, anon;
grant execute on function public.professional_get_client_first_name(bigint) to authenticated;