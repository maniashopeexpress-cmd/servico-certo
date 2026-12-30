create or replace function public.admin_activate_own_professional_profile()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sessão inválida.' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from private.admin_users a
    where a.user_id = v_user_id
  ) then
    raise exception 'Apenas a conta administrativa pode usar esta operação.' using errcode = '42501';
  end if;

  update public.profiles
  set account_type = 'both',
      is_active = true,
      updated_at = now()
  where id = v_user_id;

  if not found then
    raise exception 'Cadastro principal não encontrado.';
  end if;

  return true;
end;
$$;

revoke all on function public.admin_activate_own_professional_profile() from public, anon, authenticated;
grant execute on function public.admin_activate_own_professional_profile() to authenticated;
