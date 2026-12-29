grant select on table public.service_request_photo_submissions to authenticated;

drop policy if exists "Clients admins and eligible professionals read photo submissions"
  on public.service_request_photo_submissions;

create policy "Clients admins and eligible professionals read photo submissions"
  on public.service_request_photo_submissions
  for select
  to authenticated
  using (
    client_id = (select auth.uid())
    or (select private.is_admin())
    or (
      status = 'approved'
      and private.professional_can_view_request_photos(request_id)
    )
  );
