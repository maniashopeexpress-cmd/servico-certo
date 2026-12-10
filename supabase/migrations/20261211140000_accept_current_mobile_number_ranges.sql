-- Until the 2027 regulatory transition, SMP 9-digit access codes may begin with 7, 8 or 9.
do $$
declare r record; def text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('create_pending_service_request','create_service_request')
  loop
    def := pg_get_functiondef(r.oid);
    if position('left(v_local_phone, 1) = ''9''' in def) = 0 then
      raise exception 'Expected mobile validation pattern not found in function %', r.oid;
    end if;
    execute replace(def, 'left(v_local_phone, 1) = ''9''', 'left(v_local_phone, 1) between ''7'' and ''9''');
  end loop;
end $$;
