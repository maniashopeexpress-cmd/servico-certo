CREATE OR REPLACE FUNCTION public.admin_user_deletion_manifest(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v jsonb;
begin
 if auth.role() <> 'service_role' then raise exception 'Acesso não autorizado.' using errcode='42501'; end if;
 select jsonb_build_object(
  'objects',coalesce((select jsonb_agg(jsonb_build_object('bucket_id',o.bucket_id,'name',o.name)) from storage.objects o where o.owner=p_user_id or o.owner_id=p_user_id::text),'[]'::jsonb),
  'request_ids',coalesce((select jsonb_agg(sr.id) from public.service_requests sr where sr.client_id=p_user_id),'[]'::jsonb)
 ) into v;
 return v;
end;$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_user_records(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_request_ids bigint[]; v_contract_ids bigint[]; v_proposal_ids bigint[];
begin
 if auth.role()<>'service_role' then raise exception 'Acesso não autorizado.' using errcode='42501'; end if;
 if exists(select 1 from private.admin_users where user_id=p_user_id) then raise exception 'Contas administrativas são protegidas.' using errcode='42501'; end if;
 select coalesce(array_agg(id),'{}'::bigint[]) into v_request_ids from public.service_requests where client_id=p_user_id;
 select coalesce(array_agg(id),'{}'::bigint[]) into v_proposal_ids from public.proposals where professional_id=p_user_id or request_id=any(v_request_ids);
 select coalesce(array_agg(id),'{}'::bigint[]) into v_contract_ids from public.contracts where client_id=p_user_id or professional_id=p_user_id or request_id=any(v_request_ids) or proposal_id=any(v_proposal_ids);
 delete from public.service_report_messages where sender_id=p_user_id;
 delete from public.service_reports where reporter_id=p_user_id or reported_user_id=p_user_id or request_id=any(v_request_ids);
 delete from public.reviews where client_id=p_user_id or professional_id=p_user_id or contract_id=any(v_contract_ids);
 delete from public.service_completions where client_id=p_user_id or professional_id=p_user_id or contract_id=any(v_contract_ids);
 delete from public.contracts where id=any(v_contract_ids);
 delete from public.proposals where id=any(v_proposal_ids) or professional_id=p_user_id;
 delete from public.service_requests where id=any(v_request_ids);
 delete from public.professional_request_followups where professional_id=p_user_id;
 delete from public.professional_request_unlocks where professional_id=p_user_id;
 delete from public.professional_service_options where professional_id=p_user_id;
 delete from public.professional_services where professional_id=p_user_id;
 delete from public.professional_public_stats where professional_id=p_user_id;
 delete from public.notifications where user_id=p_user_id;
 delete from public.admin_banned_users where user_id=p_user_id;
 delete from public.professional_private_profiles where user_id=p_user_id;
 delete from private.client_private_details where user_id=p_user_id;
 delete from public.profiles where id=p_user_id;
 return jsonb_build_object('ok',true,'requests_deleted',cardinality(v_request_ids));
end;$function$;
REVOKE ALL ON FUNCTION public.admin_user_deletion_manifest(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_delete_user_records(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_user_deletion_manifest(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_records(uuid) TO service_role;