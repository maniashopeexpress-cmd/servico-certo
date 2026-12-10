create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.is_admin(), false);
$$;

revoke all on function public.is_current_user_admin() from public, anon;
grant execute on function public.is_current_user_admin() to authenticated;

create or replace function public.admin_list_service_requests()
returns table (
  id bigint,
  title text,
  description text,
  status text,
  created_at timestamptz,
  category_name text,
  neighborhood_name text,
  client_name text,
  client_phone text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Acesso não autorizado';
  end if;

  return query
  select sr.id, sr.title, sr.description, sr.status, sr.created_at,
         sc.name, n.name, p.full_name, p.phone
  from public.service_requests sr
  left join public.service_categories sc on sc.id = sr.category_id
  left join public.neighborhoods n on n.id = sr.neighborhood_id
  left join public.profiles p on p.id = sr.client_id
  order by sr.created_at desc;
end;
$$;

revoke all on function public.admin_list_service_requests() from public, anon;
grant execute on function public.admin_list_service_requests() to authenticated;
