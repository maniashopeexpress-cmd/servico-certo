-- Client portal: authenticated customers can read only their own requests.
-- Moderation remains independent: pending_review requests stay hidden from professionals.
create or replace function public.client_list_own_service_requests()
returns table (
  id bigint,
  title text,
  description text,
  status text,
  created_at timestamptz,
  category_name text,
  neighborhood_name text
)
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'É necessário entrar na conta para consultar seus pedidos';
  end if;

  return query
  select
    sr.id,
    sr.title,
    sr.description,
    sr.status,
    sr.created_at,
    sc.name,
    n.name
  from public.service_requests sr
  left join public.service_categories sc on sc.id = sr.category_id
  left join public.neighborhoods n on n.id = sr.neighborhood_id
  where sr.client_id = v_user_id
  order by sr.created_at desc, sr.id desc;
end;
$function$;

grant select (id, title, description, status, created_at, category_id, neighborhood_id) on public.service_requests to authenticated;

revoke all on function public.client_list_own_service_requests() from public, anon;
grant execute on function public.client_list_own_service_requests() to authenticated;
