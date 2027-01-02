create or replace function public.check_signup_phone(p_phone text)
returns table(already_registered boolean, masked_email text)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_phone text := pg_catalog.regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_hash text;
  v_matches integer;
  v_email text;
  v_local text;
  v_domain text;
  v_domain_name text;
  v_domain_suffix text;
begin
  -- O formulário aceita somente DDD + número (11 dígitos), sem código do país.
  if pg_catalog.length(v_phone) <> 11 then
    raise exception 'Informe um celular válido com DDD, sem código do país.';
  end if;

  v_hash := pg_catalog.md5(v_phone);

  delete from private.signup_phone_lookup_attempts
  where attempted_at < pg_catalog.now() - interval '1 day';

  if (
    select pg_catalog.count(*)
    from private.signup_phone_lookup_attempts
    where phone_hash = v_hash
      and attempted_at > pg_catalog.now() - interval '15 minutes'
  ) >= 5 then
    raise exception 'Muitas consultas para este telefone. Aguarde 15 minutos e tente novamente.';
  end if;

  insert into private.signup_phone_lookup_attempts(phone_hash) values (v_hash);

  -- Reconhece registros antigos armazenados com +55, sem aceitar esse formato no formulário.
  select pg_catalog.count(*), pg_catalog.min(u.email)
    into v_matches, v_email
  from public.profiles p
  join auth.users u on u.id = p.id
  where pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g') = v_phone
     or pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g') = '55' || v_phone;

  if v_matches = 0 then
    return query select false, null::text;
    return;
  end if;

  if v_matches > 1 or v_email is null then
    return query select true, null::text;
    return;
  end if;

  v_local := pg_catalog.split_part(v_email, '@', 1);
  v_domain := pg_catalog.split_part(v_email, '@', 2);
  v_domain_name := pg_catalog.split_part(v_domain, '.', 1);
  v_domain_suffix := pg_catalog.substr(v_domain, pg_catalog.length(v_domain_name) + 1);

  return query
  select true,
    pg_catalog.left(v_local, least(2, pg_catalog.length(v_local)))
    || pg_catalog.repeat('*', greatest(pg_catalog.length(v_local) - 2, 2))
    || '@'
    || pg_catalog.left(v_domain_name, 1)
    || pg_catalog.repeat('*', greatest(pg_catalog.length(v_domain_name) - 1, 2))
    || v_domain_suffix;
end;
$function$;

revoke all on function public.check_signup_phone(text) from public;
revoke all on function public.check_signup_phone(text) from anon;
revoke all on function public.check_signup_phone(text) from authenticated;
grant execute on function public.check_signup_phone(text) to anon;
grant execute on function public.check_signup_phone(text) to authenticated;
