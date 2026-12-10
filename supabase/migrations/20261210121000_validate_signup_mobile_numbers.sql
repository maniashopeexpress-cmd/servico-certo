
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_account_type text;
  v_full_name text;
  v_category_id bigint;
  v_age integer;
  v_years integer;
  v_neighborhood_id bigint;
  v_phone_digits text;
begin
  v_account_type := coalesce(new.raw_user_meta_data ->> 'account_type', 'client');
  v_full_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_category_id := nullif(new.raw_user_meta_data ->> 'service_category_id', '')::bigint;
  v_age := nullif(new.raw_user_meta_data ->> 'age', '')::integer;
  v_years := nullif(new.raw_user_meta_data ->> 'years_experience', '')::integer;
  v_neighborhood_id := nullif(new.raw_user_meta_data ->> 'neighborhood_id', '')::bigint;
  v_phone_digits := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g');

  if left(v_phone_digits, 2) = '55' and length(v_phone_digits) in (12, 13) then
    v_phone_digits := substring(v_phone_digits from 3);
  end if;

  if v_phone_digits <> '' and (
    length(v_phone_digits) <> 11
    or not exists (
      select 1
      from public.area_codes ac
      join public.phone_number_rules r on r.ddd = ac.ddd
      where ac.ddd = left(v_phone_digits, 2)
        and r.number_type = 'mobile'
        and r.subscriber_length = 9
        and left(substring(v_phone_digits from 3), 1)::smallint between r.first_digit_from and r.first_digit_to
    )
  ) then
    raise exception 'Celular inválido. Informe DDD válido e 9 dígitos começando por 9.';
  end if;

  if v_account_type not in ('client', 'professional', 'both') then
    raise exception 'Tipo de conta invalido';
  end if;
  if v_full_name is null then
    raise exception 'Nome obrigatorio';
  end if;
  if v_neighborhood_id is not null and not exists (
    select 1 from public.neighborhoods n where n.id = v_neighborhood_id and n.city_id = 1
  ) then
    raise exception 'Bairro invalido';
  end if;

  insert into public.profiles (
    id, full_name, phone, account_type, is_active, age, neighborhood, neighborhood_id, bio, created_at, updated_at
  ) values (
    new.id,
    v_full_name,
    nullif(v_phone_digits, ''),
    v_account_type,
    false,
    v_age,
    nullif(trim(new.raw_user_meta_data ->> 'neighborhood'), ''),
    v_neighborhood_id,
    nullif(trim(new.raw_user_meta_data ->> 'bio'), ''),
    now(),
    now()
  );

  if v_account_type in ('professional', 'both') and v_category_id is not null then
    insert into public.professional_services (
      professional_id, category_id, description, years_experience, is_active, created_at
    ) values (
      new.id,
      v_category_id,
      nullif(trim(new.raw_user_meta_data ->> 'bio'), ''),
      v_years,
      false,
      now()
    )
    on conflict do nothing;
  end if;

  return new;
end;
$function$;
