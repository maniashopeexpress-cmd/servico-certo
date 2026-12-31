CREATE OR REPLACE FUNCTION public.admin_list_client_private_details(p_user_ids uuid[])
RETURNS SETOF jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT to_jsonb(c)
  FROM private.client_private_details AS c
  WHERE c.user_id = ANY(p_user_ids);
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_client_private_details(p_user_id uuid, p_patch jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT (p_patch ?| ARRAY['postal_code','city','state','street','address_number','address_complement','neighborhood']) THEN
    RETURN false;
  END IF;

  UPDATE private.client_private_details AS c
  SET
    postal_code = CASE WHEN p_patch ? 'postal_code' THEN p_patch->>'postal_code' ELSE c.postal_code END,
    city = CASE WHEN p_patch ? 'city' THEN p_patch->>'city' ELSE c.city END,
    state = CASE WHEN p_patch ? 'state' THEN p_patch->>'state' ELSE c.state END,
    street = CASE WHEN p_patch ? 'street' THEN p_patch->>'street' ELSE c.street END,
    address_number = CASE WHEN p_patch ? 'address_number' THEN p_patch->>'address_number' ELSE c.address_number END,
    address_complement = CASE WHEN p_patch ? 'address_complement' THEN p_patch->>'address_complement' ELSE c.address_complement END,
    neighborhood = CASE WHEN p_patch ? 'neighborhood' THEN p_patch->>'neighborhood' ELSE c.neighborhood END,
    updated_at = now()
  WHERE c.user_id = p_user_id;

  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_client_private_details(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_client_private_details(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_client_private_details(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_client_private_details(uuid, jsonb) TO service_role;
