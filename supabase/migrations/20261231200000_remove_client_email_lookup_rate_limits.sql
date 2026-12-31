-- Remove per-email and per-IP throttling from the client email lookup.
-- Keep format validation and the existing SECURITY DEFINER lookup behavior.
CREATE OR REPLACE FUNCTION public.lookup_client_email_registered(
  p_email text,
  p_ip text DEFAULT 'unknown'::text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
DECLARE
  v_email text;
  v_exists boolean;
BEGIN
  v_email := lower(trim(coalesce(p_email, '')));

  IF length(v_email) < 6
     OR length(v_email) > 254
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'E-mail inválido.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE lower(u.email) = v_email
  ) INTO v_exists;

  RETURN v_exists;
END;
$function$;
