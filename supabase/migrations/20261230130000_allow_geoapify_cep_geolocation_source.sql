create or replace function public.cache_cep_geolocation(
  p_cep text,
  p_latitude double precision,
  p_longitude double precision,
  p_source text
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Acesso não autorizado';
  end if;

  if p_cep !~ '^[0-9]{8}$'
     or p_latitude is null or p_latitude < -90 or p_latitude > 90
     or p_longitude is null or p_longitude < -180 or p_longitude > 180
     or p_source not in ('brasilapi', 'google_geocoding', 'geoapify') then
    raise exception 'CEP, fonte ou coordenadas inválidos';
  end if;

  insert into private.cep_geolocations(postal_code, latitude, longitude, source, updated_at)
  values (p_cep, p_latitude, p_longitude, p_source, now())
  on conflict (postal_code) do update set
    latitude = excluded.latitude,
    longitude = excluded.longitude,
    source = excluded.source,
    updated_at = excluded.updated_at;
end;
$function$;

revoke all on function public.cache_cep_geolocation(text, double precision, double precision, text) from public, anon, authenticated;
grant execute on function public.cache_cep_geolocation(text, double precision, double precision, text) to service_role;
