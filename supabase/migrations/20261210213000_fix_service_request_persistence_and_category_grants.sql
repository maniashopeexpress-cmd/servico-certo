alter table public.service_requests
  add column if not exists submission_key text;

create unique index if not exists service_requests_submission_key_uidx
  on public.service_requests (submission_key)
  where submission_key is not null;

alter table public.service_categories enable row level security;
grant select on table public.service_categories to anon, authenticated;

create or replace function public.create_service_request(
  p_submission_key text,
  p_category_id bigint,
  p_neighborhood_id bigint,
  p_title text,
  p_description text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request_id bigint;
begin
  if v_user_id is null then
    raise exception 'É necessário entrar na conta para registrar o pedido';
  end if;
  if p_submission_key is null or length(trim(p_submission_key)) < 12 then
    raise exception 'Identificador do pedido inválido';
  end if;
  if p_description is null or length(trim(p_description)) < 3 then
    raise exception 'Descreva o serviço antes de enviar';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.account_type in ('client', 'both')
  ) then
    raise exception 'Esta conta não está habilitada para criar pedidos de cliente';
  end if;
  if not exists (
    select 1 from public.service_categories c
    where c.id = p_category_id and c.is_active = true and c.launch_available = true
  ) then
    raise exception 'Categoria indisponível';
  end if;
  if not exists (
    select 1 from public.neighborhoods n
    where n.id = p_neighborhood_id and n.city_id = 1
  ) then
    raise exception 'Bairro inválido';
  end if;

  insert into public.service_requests (
    client_id, category_id, neighborhood_id, title, description, status, submission_key
  ) values (
    v_user_id, p_category_id, p_neighborhood_id,
    left(coalesce(nullif(trim(p_title), ''), 'Solicitação de serviço'), 200),
    trim(p_description), 'pending_review', p_submission_key
  )
  on conflict (submission_key) where submission_key is not null do nothing;

  select r.id into v_request_id
  from public.service_requests r
  where r.submission_key = p_submission_key
    and r.client_id = v_user_id;

  if v_request_id is null then
    raise exception 'Não foi possível confirmar o registro deste pedido';
  end if;
  return v_request_id;
end;
$$;

revoke all on function public.create_service_request(text, bigint, bigint, text, text) from public;
revoke all on function public.create_service_request(text, bigint, bigint, text, text) from anon;
grant execute on function public.create_service_request(text, bigint, bigint, text, text) to authenticated;
