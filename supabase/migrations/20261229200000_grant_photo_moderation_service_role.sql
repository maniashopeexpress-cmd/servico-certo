-- The photo moderation Edge Function uses the server-side service_role client.
-- Keep direct browser access blocked; the client writes only through SECURITY DEFINER RPCs.
revoke all on table public.service_request_photo_submissions from anon, authenticated;
grant select, update on table public.service_request_photo_submissions to service_role;
