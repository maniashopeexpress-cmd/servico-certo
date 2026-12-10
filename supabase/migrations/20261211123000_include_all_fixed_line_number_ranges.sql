-- Anatel assigns 8-digit STFC/SCM access codes beginning with digits 2 through 6.
do $$
declare r record; def text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('create_pending_service_request','create_service_request')
  loop
    def := pg_get_functiondef(r.oid);
    if position('between ''2'' and ''5''' in def) = 0 then
      raise exception 'Expected fixed-line validation pattern not found in function %', r.oid;
    end if;
    execute replace(def, 'between ''2'' and ''5''', 'between ''2'' and ''6''');
  end loop;
end $$;
