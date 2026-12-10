create table if not exists public.phone_number_rules (
  ddd text not null references public.area_codes(ddd) on update cascade on delete cascade,
  number_type text not null check (number_type in ('mobile', 'landline')),
  subscriber_length smallint not null check (subscriber_length in (8, 9)),
  first_digit_from smallint not null check (first_digit_from between 0 and 9),
  first_digit_to smallint not null check (first_digit_to between first_digit_from and 9),
  primary key (ddd, number_type)
);

insert into public.phone_number_rules (ddd, number_type, subscriber_length, first_digit_from, first_digit_to)
select ac.ddd, rules.number_type, rules.subscriber_length, rules.first_digit_from, rules.first_digit_to
from public.area_codes ac
cross join (values
  ('mobile'::text, 9::smallint, 9::smallint, 9::smallint),
  ('landline'::text, 8::smallint, 2::smallint, 5::smallint)
) as rules(number_type, subscriber_length, first_digit_from, first_digit_to)
on conflict (ddd, number_type) do update
set subscriber_length = excluded.subscriber_length,
    first_digit_from = excluded.first_digit_from,
    first_digit_to = excluded.first_digit_to;

alter table public.phone_number_rules enable row level security;
revoke all on public.phone_number_rules from anon, authenticated;
grant select on public.phone_number_rules to anon, authenticated;
drop policy if exists "Phone numbering rules are publicly readable" on public.phone_number_rules;
create policy "Phone numbering rules are publicly readable"
on public.phone_number_rules for select to anon, authenticated using (true);

create or replace function public.is_valid_brazilian_phone(p_phone text)
returns boolean
language plpgsql
stable
set search_path = ''
as $function$
declare
  v_digits text;
  v_ddd text;
  v_local text;
begin
  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if v_digits = '' then
    return true;
  end if;

  if left(v_digits, 2) = '55' and length(v_digits) in (12, 13) then
    v_digits := substring(v_digits from 3);
  end if;

  if length(v_digits) not in (10, 11) then
    return false;
  end if;

  v_ddd := left(v_digits, 2);
  v_local := substring(v_digits from 3);

  return exists (
    select 1
    from public.area_codes ac
    join public.phone_number_rules r on r.ddd = ac.ddd
    where ac.ddd = v_ddd
      and r.subscriber_length = length(v_local)
      and left(v_local, 1)::smallint between r.first_digit_from and r.first_digit_to
  );
end;
$function$;

revoke all on function public.is_valid_brazilian_phone(text) from public;
grant execute on function public.is_valid_brazilian_phone(text) to anon, authenticated;

do $migration$
declare
  v_signature regprocedure;
  v_definition text;
  v_old text := $old$
  v_phone_digits := regexp_replace(coalesce(p_client_phone, ''), '[^0-9]', '', 'g');
  if left(v_phone_digits, 2) = '55' and length(v_phone_digits) > 11 then
    v_phone_digits := substring(v_phone_digits from 3);
  end if;
  if v_phone_digits <> '' then
    if length(v_phone_digits) < 2 or not exists (
      select 1 from public.area_codes where ddd = left(v_phone_digits, 2)
    ) then
      raise exception 'DDD inválido. Informe um DDD válido do Brasil.';
    end if;
    v_local_phone := substring(v_phone_digits from 3);
    if not (
      (length(v_local_phone) = 9 and left(v_local_phone, 1) between '7' and '9')
      or
      (length(v_local_phone) = 8 and left(v_local_phone, 1) between '2' and '6')
    ) then
      raise exception 'Telefone inválido. Informe celular com 9 dígitos iniciando em 9 ou telefone fixo com 8 dígitos iniciando de 2 a 5.';
    end if;
  end if;
$old$;
  v_new text := $new$
  if nullif(trim(p_client_phone), '') is not null
     and not public.is_valid_brazilian_phone(p_client_phone) then
    raise exception 'Telefone inválido. Celular deve ter 9 dígitos começando por 9; telefone fixo deve ter 8 dígitos começando de 2 a 5, com DDD válido.';
  end if;
$new$;
begin
  foreach v_signature in array array[
    'public.create_pending_service_request(text,bigint,bigint,text,text,text,text,text)'::regprocedure,
    'public.create_service_request(text,bigint,bigint,text,text,text,text,text[])'::regprocedure
  ]
  loop
    select pg_get_functiondef(v_signature::oid) into v_definition;
    if position(v_old in v_definition) = 0 then
      raise exception 'Não foi possível localizar o bloco de validação esperado em %.', v_signature;
    end if;
    v_definition := replace(v_definition, v_old, v_new);
    execute v_definition;
  end loop;
end;
$migration$;