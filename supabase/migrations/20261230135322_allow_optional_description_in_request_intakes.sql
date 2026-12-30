do $migration$
declare
  r record;
  v_definition text;
  v_old_check text := 'if p_description is null or length(trim(p_description)) < 3 then raise exception ''Descreva o serviço.''; end if;';
  v_new_check text := 'if length(trim(coalesce(p_description, ''''))) > 2000 then raise exception ''A descrição não pode ultrapassar 2.000 caracteres.''; end if;';
begin
  for r in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname='create_pending_service_request'
      and p.oid::regprocedure::text in (
        'create_pending_service_request(text,bigint,bigint,text,text,text,text,text,text,text,text,bigint[])',
        'create_pending_service_request(text,bigint,bigint,text,text,text,text,text,text,text,text,bigint[],text,text,text,text)',
        'create_pending_service_request(text,bigint,bigint,text,text,text,text,text,text,text,text,bigint[],text,text,text,text,boolean)'
      )
  loop
    v_definition := pg_get_functiondef(r.oid);
    if position(v_old_check in v_definition)=0 then
      raise exception 'Não foi possível localizar a validação antiga da descrição na função %.', r.oid::regprocedure;
    end if;
    v_definition := replace(v_definition, v_old_check, v_new_check);
    v_definition := replace(
      v_definition,
      'trim(p_description)',
      'coalesce(nullif(trim(p_description), ''''), ''Sem descrição adicional.'')'
    );
    execute v_definition;
  end loop;
end;
$migration$;
