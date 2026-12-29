create or replace function public.client_list_own_request_unlocks(p_request_id bigint)
returns table(
  professional_id uuid,
  professional_name text,
  professional_phone text,
  professional_email text,
  unlocked_at timestamp with time zone,
  profession text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para consultar os profissionais interessados.';
  end if;

  if not exists (
    select 1
    from public.service_requests sr
    where sr.id = p_request_id
      and sr.client_id = v_uid
  ) then
    raise exception 'Solicitação não encontrada ou sem permissão de acesso.';
  end if;

  return query
  select
    p.id,
    case
      when cardinality(regexp_split_to_array(regexp_replace(trim(coalesce(p.full_name, '')), '\s+', ' ', 'g'), ' ')) > 1
      then (regexp_split_to_array(regexp_replace(trim(coalesce(p.full_name, '')), '\s+', ' ', 'g'), ' '))[1]
        || ' ' ||
        (regexp_split_to_array(regexp_replace(trim(coalesce(p.full_name, '')), '\s+', ' ', 'g'), ' '))[cardinality(regexp_split_to_array(regexp_replace(trim(coalesce(p.full_name, '')), '\s+', ' ', 'g'), ' '))])
      else nullif(trim(p.full_name), '')
    end::text,
    p.phone::text,
    u.email::text,
    pru.unlocked_at,
    sc.name::text
  from public.professional_request_unlocks pru
  join public.profiles p on p.id = pru.professional_id
  join auth.users u on u.id = p.id
  join public.service_requests sr on sr.id = pru.request_id
  join public.service_categories sc on sc.id = sr.category_id
  where pru.request_id = p_request_id
  order by pru.unlocked_at asc;
end;
$function$;

revoke all on function public.client_list_own_request_unlocks(bigint) from public, anon;
grant execute on function public.client_list_own_request_unlocks(bigint) to authenticated;