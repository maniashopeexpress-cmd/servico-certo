create or replace function public.admin_user_is_admin(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.admin_users a where a.user_id = p_user_id
  );
$$;

create or replace function public.admin_user_impact_counts(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'service_requests', (select count(*) from public.service_requests where client_id = p_user_id),
    'photo_submissions', (select count(*) from public.service_request_photo_submissions where client_id = p_user_id),
    'request_activity', (select count(*) from private.client_request_activity where client_id = p_user_id),
    'private_request_details', (select count(*) from private.service_request_private_details where client_id = p_user_id),
    'professional_unlocks', (select count(*) from public.professional_request_unlocks where professional_id = p_user_id),
    'professional_followups', (select count(*) from public.professional_request_followups where professional_id = p_user_id),
    'contracts', (select count(*) from public.contracts where client_id = p_user_id or professional_id = p_user_id),
    'conversations', (select count(*) from public.conversations where client_id = p_user_id or professional_id = p_user_id),
    'proposals', (select count(*) from public.proposals where professional_id = p_user_id),
    'reviews', (select count(*) from public.reviews where client_id = p_user_id or professional_id = p_user_id),
    'service_completions', (select count(*) from public.service_completions where client_id = p_user_id or professional_id = p_user_id),
    'professional_services', (select count(*) from public.professional_services where professional_id = p_user_id),
    'professional_options', (select count(*) from public.professional_service_options where professional_id = p_user_id),
    'professional_profile', (select count(*) from public.professional_private_profiles where user_id = p_user_id),
    'client_private_details', (select count(*) from private.client_private_details where user_id = p_user_id),
    'notifications', (select count(*) from public.notifications where user_id = p_user_id)
  );
$$;

revoke all on function public.admin_user_is_admin(uuid) from public, anon, authenticated;
revoke all on function public.admin_user_impact_counts(uuid) from public, anon, authenticated;
grant execute on function public.admin_user_is_admin(uuid) to service_role;
grant execute on function public.admin_user_impact_counts(uuid) to service_role;
