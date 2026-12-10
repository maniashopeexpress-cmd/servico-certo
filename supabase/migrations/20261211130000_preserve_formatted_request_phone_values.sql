-- Keep the validated phone in its formatted input representation for admin/profile display.
do $$
declare r record; def text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('create_pending_service_request','create_service_request')
  loop
    def := pg_get_functiondef(r.oid);
    if position('nullif(v_phone_digits,'''')' in def) = 0 then
      raise exception 'Expected normalized phone storage pattern not found in function %', r.oid;
    end if;
    execute replace(def, 'nullif(v_phone_digits,'''')', 'nullif(trim(p_client_phone),'''')');
  end loop;
end $$;
