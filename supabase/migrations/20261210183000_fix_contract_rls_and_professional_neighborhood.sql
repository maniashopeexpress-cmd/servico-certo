-- Keep service-contract participants bound to the same accepted proposal and contract.
drop policy if exists "Clients can create contracts" on public.contracts;
create policy "Clients can create contracts"
on public.contracts for insert to authenticated
with check (
  client_id = (select auth.uid())
  and exists (
    select 1 from public.proposals p
    join public.service_requests r on r.id = p.request_id
    where p.id = contracts.proposal_id
      and p.request_id = contracts.request_id
      and p.professional_id = contracts.professional_id
      and p.status = 'accepted'
      and r.id = contracts.request_id
      and r.client_id = (select auth.uid())
  )
);

drop policy if exists "Clients can create conversations" on public.conversations;
create policy "Clients can create conversations"
on public.conversations for insert to authenticated
with check (
  client_id = (select auth.uid())
  and exists (
    select 1 from public.contracts c
    where c.id = conversations.contract_id
      and c.client_id = (select auth.uid())
      and c.professional_id = conversations.professional_id
  )
);

-- Persist the selected neighborhood reference during professional signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_account_type text;
  v_full_name text;
  v_category_id bigint;
  v_age integer;
  v_years integer;
  v_neighborhood_id bigint;
begin
  v_account_type := coalesce(new.raw_user_meta_data ->> 'account_type', 'client');
  v_full_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_category_id := nullif(new.raw_user_meta_data ->> 'service_category_id', '')::bigint;
  v_age := nullif(new.raw_user_meta_data ->> 'age', '')::integer;
  v_years := nullif(new.raw_user_meta_data ->> 'years_experience', '')::integer;
  v_neighborhood_id := nullif(new.raw_user_meta_data ->> 'neighborhood_id', '')::bigint;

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
    new.raw_user_meta_data ->> 'phone',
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
