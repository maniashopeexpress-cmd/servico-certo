CREATE OR REPLACE FUNCTION public.admin_ban_user(p_user_id uuid, p_reason text DEFAULT ''::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_email text; v_cpf text; v_postal text; v_street text; v_number text; v_address_hash text; v_cpf_hash text; v_meta jsonb; v_admin uuid:=auth.uid();
begin
 if v_admin is null or not private.is_admin() then raise exception 'Acesso não autorizado.' using errcode='42501'; end if;
 if p_user_id=v_admin then raise exception 'Não é permitido banir a própria conta.' using errcode='42501'; end if;
 if exists(select 1 from private.admin_users where user_id=p_user_id) then raise exception 'Contas administrativas não podem ser banidas por esta operação.' using errcode='42501'; end if;
 select lower(trim(u.email)),u.raw_user_meta_data into v_email,v_meta from auth.users u where u.id=p_user_id;
 if v_email is null then raise exception 'Usuário não encontrado.'; end if;
 select regexp_replace(coalesce(pp.cpf,''),'[^0-9]','','g'),regexp_replace(coalesce(pp.postal_code,''),'[^0-9]','','g'),lower(trim(coalesce(pp.street,''))),lower(trim(coalesce(pp.street_number,''))) into v_cpf,v_postal,v_street,v_number from public.professional_private_profiles pp where pp.user_id=p_user_id;
 if coalesce(v_cpf,'')='' then v_cpf:=regexp_replace(coalesce(v_meta->>'cpf',''),'[^0-9]','','g'); end if;
 if coalesce(v_postal,'')='' then v_postal:=regexp_replace(coalesce(v_meta->>'postal_code',''),'[^0-9]','','g'); end if;
 if coalesce(v_street,'')='' then v_street:=lower(trim(coalesce(v_meta->>'street',''))); end if;
 if coalesce(v_number,'')='' then v_number:=lower(trim(coalesce(v_meta->>'address_number',''))); end if;
 if v_cpf is not null and length(v_cpf)=11 then v_cpf_hash:=encode(extensions.digest(v_cpf,'sha256'),'hex'); end if;
 if coalesce(v_postal,'')<>'' then v_address_hash:=encode(extensions.digest(lower(trim(coalesce(v_postal,'')))||'|'||lower(trim(coalesce(v_street,'')))||'|'||lower(trim(coalesce(v_number,''))),'sha256'),'hex'); end if;
 insert into public.admin_banned_users(user_id,email_normalized,cpf_hash,address_hash,reason,banned_by,banned_at)
 values(p_user_id,v_email,v_cpf_hash,v_address_hash,left(trim(coalesce(p_reason,'')),1000),v_admin,now())
 on conflict(user_id) do update set email_normalized=excluded.email_normalized,cpf_hash=coalesce(excluded.cpf_hash,public.admin_banned_users.cpf_hash),address_hash=coalesce(excluded.address_hash,public.admin_banned_users.address_hash),reason=excluded.reason,banned_by=excluded.banned_by,banned_at=now();
 update public.profiles set is_active=false,updated_at=now() where id=p_user_id;
 update public.service_requests set admin_archived_from_status=case when status='archived' then admin_archived_from_status else status end,status='archived',updated_at=now() where client_id=p_user_id and status<>'archived';
 return jsonb_build_object('ok',true,'email',v_email,'address_review_fingerprint_saved',v_address_hash is not null);
end;$function$;

DROP FUNCTION public.client_list_own_request_unlocks(bigint);
CREATE FUNCTION public.client_list_own_request_unlocks(p_request_id bigint)
RETURNS TABLE(professional_id uuid,professional_name text,professional_phone text,professional_email text,unlocked_at timestamptz,profession text,is_banned boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Entre na sua conta para consultar os profissionais interessados.'; end if;
 if not exists(select 1 from public.service_requests sr where sr.id=p_request_id and sr.client_id=v_uid) then raise exception 'Solicitação não encontrada ou sem permissão de acesso.'; end if;
 return query
 select p.id,
 case when cardinality(n.parts)>1 then n.parts[1]||' '||n.parts[cardinality(n.parts)] else nullif(trim(p.full_name),'') end::text,
 case when bu.user_id is not null then null else p.phone::text end,
 case when bu.user_id is not null then null else u.email::text end,
 pru.unlocked_at,sc.name::text,(bu.user_id is not null)
 from public.professional_request_unlocks pru join public.profiles p on p.id=pru.professional_id join auth.users u on u.id=p.id
 join public.service_requests sr on sr.id=pru.request_id join public.service_categories sc on sc.id=sr.category_id
 left join public.admin_banned_users bu on bu.user_id=p.id
 cross join lateral(select regexp_split_to_array(regexp_replace(trim(coalesce(p.full_name,'')),'\s+',' ','g'),' ') parts)n
 where pru.request_id=p_request_id order by pru.unlocked_at asc;
end;$function$;
REVOKE ALL ON FUNCTION public.client_list_own_request_unlocks(bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.client_list_own_request_unlocks(bigint) TO authenticated;