-- Removes rezim_rotace and pocet_cekajicich_tydnu from the portal students list (reverts 0158).
DO $rb$
DECLARE def text;
BEGIN
  SELECT pg_get_functiondef('public.practice_portal_command_core(text,jsonb)'::regprocedure) INTO def;
  IF position('rezim_rotace' in def)=0 THEN RAISE NOTICE 'already reverted'; RETURN; END IF;
  def := regexp_replace(def, 'p\.valid_to,\s*\(SELECT CASE WHEN rp\.fixed_block.*?AS pocet_cekajicich_tydnu\s*FROM', E'p.valid_to\n   FROM', 's');
  IF position('rezim_rotace' in def)>0 THEN RAISE EXCEPTION 'rollback pattern did not match'; END IF;
  EXECUTE def;
END $rb$;
