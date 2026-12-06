ALTER TABLE public.practice_portal_access
 ADD COLUMN IF NOT EXISTS require_email boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS email text,
 ADD COLUMN IF NOT EXISTS responsible_name text,
 ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
CREATE TABLE public.practice_portal_otp_codes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 access_id uuid NOT NULL REFERENCES public.practice_portal_access(id) ON DELETE CASCADE,
 code_hash text NOT NULL CHECK (code_hash ~ '^[a-f0-9]{64}$'),
 email text NOT NULL,
 responsible_name text,
 failures int NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 used_at timestamptz);
GRANT ALL ON public.practice_portal_otp_codes TO service_role;
ALTER TABLE public.practice_portal_otp_codes ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_otp_codes_access_idx ON public.practice_portal_otp_codes(access_id,created_at DESC);
CREATE INDEX practice_portal_otp_codes_created_idx ON public.practice_portal_otp_codes(created_at);
ALTER TABLE public.practice_portal_audit DROP CONSTRAINT practice_portal_audit_event_check;
ALTER TABLE public.practice_portal_audit ADD CONSTRAINT practice_portal_audit_event_check CHECK (event = ANY (ARRAY['generated','revoked','opened','login','failure','confirmation','logout','returned','otp_sent','otp_failure','otp_limit','otp_email_mismatch','require_email_on','require_email_off','reset_email']));
ALTER FUNCTION public.practice_portal_command(text,jsonb) RENAME TO practice_portal_command_core;
REVOKE ALL ON FUNCTION public.practice_portal_command_core(text,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.practice_portal_command_core(text,jsonb) TO service_role;
CREATE FUNCTION public.practice_portal_command(p_action text, p_data jsonb)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE a public.practice_portal_access; lim public.practice_portal_pin_attempts; otp public.practice_portal_otp_codes;
 site public.practice_workplaces; em text; r jsonb; wid uuid;
BEGIN
 IF p_action IN ('require_email_on','require_email_off','reset_email') THEN
  r:=public.practice_portal_command_core('status',p_data);
  IF NOT COALESCE((r->>'ok')::boolean,false) THEN RETURN r; END IF;
  wid:=(p_data->>'workplace_id')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended(wid::text,0));
  SELECT * INTO a FROM public.practice_portal_access WHERE workplace_id=wid FOR UPDATE;
  IF a.id IS NULL THEN RETURN jsonb_build_object('ok',false); END IF;
  IF p_action='require_email_off' THEN
   UPDATE public.practice_portal_access SET require_email=false WHERE id=a.id;
  ELSE
   UPDATE public.practice_portal_access SET require_email=true,
    email=CASE WHEN p_action='reset_email' THEN NULL ELSE email END,
    responsible_name=CASE WHEN p_action='reset_email' THEN NULL ELSE responsible_name END,
    email_verified_at=CASE WHEN p_action='reset_email' THEN NULL ELSE email_verified_at END WHERE id=a.id;
   UPDATE public.practice_portal_sessions SET revoked_at=clock_timestamp() WHERE access_id=a.id AND revoked_at IS NULL;
   UPDATE public.practice_portal_otp_codes SET used_at=clock_timestamp() WHERE access_id=a.id AND used_at IS NULL;
  END IF;
  INSERT INTO public.practice_portal_audit(access_id,event,actor_id) VALUES(a.id,p_action,(p_data->>'actor_id')::uuid);
  p_action:='status';
 END IF;
 IF p_action IN ('generate','revoke','status') THEN
  r:=public.practice_portal_command_core(p_action,p_data);
  wid:=(p_data->>'workplace_id')::uuid;
  IF p_action='generate' AND COALESCE((r->>'ok')::boolean,false) THEN
   UPDATE public.practice_portal_access SET require_email=true,email=NULL,responsible_name=NULL,email_verified_at=NULL WHERE workplace_id=wid;
   UPDATE public.practice_portal_otp_codes SET used_at=clock_timestamp() WHERE used_at IS NULL AND access_id IN (SELECT id FROM public.practice_portal_access WHERE workplace_id=wid);
  END IF;
  IF COALESCE((r->>'ok')::boolean,false) THEN
   SELECT * INTO a FROM public.practice_portal_access WHERE workplace_id=wid;
   r:=r||jsonb_build_object('require_email',COALESCE(a.require_email,false),'email_verified',a.email_verified_at IS NOT NULL,
    'email_masked',CASE WHEN a.email IS NULL THEN NULL ELSE left(a.email,1)||'***@'||split_part(a.email,'@',2) END);
  END IF;
  RETURN r;
 END IF;
 IF p_action NOT IN ('login','otp_send','otp_verify') THEN RETURN public.practice_portal_command_core(p_action,p_data); END IF;
 SELECT * INTO a FROM public.practice_portal_access WHERE token_hash=p_data->>'token_hash' FOR UPDATE;
 IF p_action='login' AND NOT COALESCE(a.require_email,false) THEN RETURN public.practice_portal_command_core('login',p_data); END IF;
 INSERT INTO public.practice_portal_pin_attempts(token_hash) VALUES(p_data->>'token_hash') ON CONFLICT DO NOTHING;
 SELECT * INTO lim FROM public.practice_portal_pin_attempts WHERE token_hash=p_data->>'token_hash' FOR UPDATE;
 IF lim.locked_until IS NOT NULL AND lim.locked_until<=clock_timestamp() THEN
  UPDATE public.practice_portal_pin_attempts SET failures=0,locked_until=NULL WHERE token_hash=lim.token_hash RETURNING * INTO lim;
 END IF;
 IF lim.locked_until>clock_timestamp() OR a.id IS NULL OR a.revoked_at IS NOT NULL OR NOT a.require_email OR (a.accepted_at IS NULL AND a.expires_at<=clock_timestamp()) OR a.pin_hash IS DISTINCT FROM p_data->>'pin_hash' THEN
  IF NOT COALESCE(lim.locked_until>clock_timestamp(),false) THEN
   UPDATE public.practice_portal_pin_attempts SET failures=least(failures+1,5),locked_until=CASE WHEN failures+1>=5 THEN clock_timestamp()+interval '10 minutes' ELSE NULL END,updated_at=clock_timestamp() WHERE token_hash=lim.token_hash;
  END IF;
  INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'failure');
  RETURN jsonb_build_object('ok',false);
 END IF;
 SELECT * INTO site FROM public.practice_workplaces WHERE id=a.workplace_id;
 IF site.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=site.company_id AND archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.schools WHERE id=site.school_id AND is_demo) OR NOT public.school_module_active(site.school_id,'practice_diary') THEN RETURN jsonb_build_object('ok',false); END IF;
 UPDATE public.practice_portal_pin_attempts SET failures=0,locked_until=NULL,updated_at=clock_timestamp() WHERE token_hash=lim.token_hash;
 IF p_action='login' THEN
  RETURN jsonb_build_object('ok',true,'otp_required',true,'email_known',a.email IS NOT NULL,'workplace_name',site.name);
 END IF;
 IF p_action='otp_send' THEN
  em:=nullif(lower(btrim(coalesce(p_data->>'email',''))),'');
  IF a.email IS NOT NULL THEN
   IF em IS NOT NULL AND em<>a.email THEN
    INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'otp_email_mismatch');
    RETURN jsonb_build_object('ok',false);
   END IF;
   em:=a.email;
  ELSIF em IS NULL OR length(em)>254 OR em !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(btrim(coalesce(p_data->>'responsible_name','')))<2 THEN
   RETURN jsonb_build_object('ok',false);
  END IF;
  IF (SELECT count(*) FROM public.practice_portal_otp_codes WHERE access_id=a.id AND created_at>clock_timestamp()-interval '1 hour')>=3
   OR (SELECT count(*) FROM public.practice_portal_otp_codes WHERE access_id=a.id AND created_at>clock_timestamp()-interval '1 day')>=10
   OR (SELECT count(*) FROM public.practice_portal_otp_codes WHERE created_at>clock_timestamp()-interval '1 day')>=50 THEN
   INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'otp_limit');
   RETURN jsonb_build_object('ok',false);
  END IF;
  UPDATE public.practice_portal_otp_codes SET used_at=clock_timestamp() WHERE access_id=a.id AND used_at IS NULL;
  INSERT INTO public.practice_portal_otp_codes(access_id,code_hash,email,responsible_name,expires_at)
   VALUES(a.id,p_data->>'code_hash',em,CASE WHEN a.email IS NULL THEN left(btrim(p_data->>'responsible_name'),120) END,clock_timestamp()+interval '10 minutes');
  INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'otp_sent');
  RETURN jsonb_build_object('ok',true,'send_to',em,'email_masked',left(em,1)||'***@'||split_part(em,'@',2));
 END IF;
 SELECT * INTO otp FROM public.practice_portal_otp_codes WHERE access_id=a.id AND used_at IS NULL ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF otp.id IS NULL OR otp.expires_at<=clock_timestamp() OR otp.failures>=5 THEN
  INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'otp_failure');
  RETURN jsonb_build_object('ok',false);
 END IF;
 IF otp.code_hash IS DISTINCT FROM p_data->>'code_hash' THEN
  UPDATE public.practice_portal_otp_codes SET failures=failures+1,used_at=CASE WHEN failures+1>=5 THEN clock_timestamp() END WHERE id=otp.id;
  IF otp.failures+1>=5 THEN
   UPDATE public.practice_portal_pin_attempts SET failures=5,locked_until=clock_timestamp()+interval '10 minutes',updated_at=clock_timestamp() WHERE token_hash=lim.token_hash;
  END IF;
  INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'otp_failure');
  RETURN jsonb_build_object('ok',false);
 END IF;
 UPDATE public.practice_portal_otp_codes SET used_at=clock_timestamp() WHERE id=otp.id;
 UPDATE public.practice_portal_access SET email=COALESCE(email,otp.email),responsible_name=COALESCE(responsible_name,otp.responsible_name),email_verified_at=COALESCE(email_verified_at,clock_timestamp()) WHERE id=a.id;
 r:=public.practice_portal_command_core('login',p_data);
 RETURN r||jsonb_build_object('responsible_name',(SELECT responsible_name FROM public.practice_portal_access WHERE id=a.id));
END $function$;
REVOKE ALL ON FUNCTION public.practice_portal_command(text,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.practice_portal_command(text,jsonb) TO service_role;