create table if not exists private.client_email_lookup_limits (
  email_hash text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now()
);

revoke all on table private.client_email_lookup_limits from public, anon, authenticated;

create or replace function public.lookup_client_email_registered(p_email text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth, extensions
as $$
declare
  v_email text;
  v_hash text;
  v_attempts integer;
  v_exists boolean;
begin
  v_email := lower(trim(coalesce(p_email, '')));
  if length(v_email) < 6 or length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'E-mail inválido.';
  end if;

  v_hash := encode(extensions.digest(v_email, 'sha256'), 'hex');

  insert into private.client_email_lookup_limits(email_hash, attempts, window_started_at)
  values (v_hash, 1, now())
  on conflict (email_hash) do update
    set attempts = case
      when private.client_email_lookup_limits.window_started_at < now() - interval '1 hour' then 1
      else private.client_email_lookup_limits.attempts + 1
    end,
    window_started_at = case
      when private.client_email_lookup_limits.window_started_at < now() - interval '1 hour' then now()
      else private.client_email_lookup_limits.window_started_at
    end
  returning attempts into v_attempts;

  if v_attempts > 8 then
    raise exception 'Limite de consultas para este e-mail atingido. Tente novamente mais tarde.';
  end if;

  select exists (select 1 from auth.users u where lower(u.email) = v_email) into v_exists;
  return v_exists;
end;
$$;

revoke all on function public.lookup_client_email_registered(text) from public, anon, authenticated;
grant execute on function public.lookup_client_email_registered(text) to service_role;
