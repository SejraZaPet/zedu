-- Draft only. New objects exclusively; never changes existing tables/functions/grants.
CREATE TABLE public.practice_portal_access (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workplace_id uuid NOT NULL UNIQUE REFERENCES public.practice_workplaces(id),
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'), pin_hash text NOT NULL CHECK(pin_hash ~ '^[a-f0-9]{64}$'),
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days',
 accepted_at timestamptz, consent_version text, revoked_at timestamptz
);
GRANT ALL ON public.practice_portal_access TO service_role;
REVOKE ALL ON public.practice_portal_access FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_access ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_access_creator_idx ON public.practice_portal_access(created_by);
CREATE TABLE public.practice_portal_sessions (
 id uuid PRIMARY KEY, access_id uuid NOT NULL REFERENCES public.practice_portal_access(id), nonce_hash text NOT NULL CHECK(nonce_hash ~ '^[a-f0-9]{64}$'),
 last_activity timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz
);
GRANT ALL ON public.practice_portal_sessions TO service_role;
REVOKE ALL ON public.practice_portal_sessions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_sessions_access_idx ON public.practice_portal_sessions(access_id);
CREATE TABLE public.practice_portal_pin_attempts (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[a-f0-9]{64}$'), failures integer NOT NULL DEFAULT 0 CHECK(failures BETWEEN 0 AND 5),
 locked_until timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.practice_portal_pin_attempts TO service_role;
REVOKE ALL ON public.practice_portal_pin_attempts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_pin_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_pin_attempts_updated_idx ON public.practice_portal_pin_attempts(updated_at);
CREATE TABLE public.practice_portal_request_limits (
 key_hash text PRIMARY KEY CHECK(key_hash ~ '^[a-f0-9]{64}$'), window_started timestamptz NOT NULL DEFAULT now(), requests integer NOT NULL DEFAULT 0
);
GRANT ALL ON public.practice_portal_request_limits TO service_role;
REVOKE ALL ON public.practice_portal_request_limits FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_request_limits ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_request_limits_window_idx ON public.practice_portal_request_limits(window_started);
CREATE TABLE public.practice_portal_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), access_id uuid REFERENCES public.practice_portal_access(id),
 session_id uuid REFERENCES public.practice_portal_sessions(id), event text NOT NULL CHECK(event IN ('generated','revoked','opened','login','failure','confirmation','logout')),
 actor_id uuid, responsible_name text CHECK(length(responsible_name) BETWEEN 2 AND 120), week_id uuid REFERENCES public.practice_diary_weeks(id), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.practice_portal_audit TO service_role;
REVOKE ALL ON public.practice_portal_audit FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_audit ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_audit_access_idx ON public.practice_portal_audit(access_id,created_at DESC);
CREATE INDEX practice_portal_audit_session_idx ON public.practice_portal_audit(session_id);
CREATE INDEX practice_portal_audit_actor_idx ON public.practice_portal_audit(actor_id);
CREATE INDEX practice_portal_audit_week_idx ON public.practice_portal_audit(week_id);
CREATE TABLE public.practice_portal_confirmations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), week_id uuid NOT NULL UNIQUE REFERENCES public.practice_diary_weeks(id),
 access_id uuid NOT NULL REFERENCES public.practice_portal_access(id), session_id uuid NOT NULL REFERENCES public.practice_portal_sessions(id),
 grade smallint NOT NULL CHECK(grade BETWEEN 1 AND 5), evaluation text NOT NULL CHECK(length(btrim(evaluation)) BETWEEN 1 AND 10000),
 responsible_name text NOT NULL CHECK(length(btrim(responsible_name)) BETWEEN 2 AND 120),
 confirmed_hours numeric NOT NULL CHECK(confirmed_hours>0), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT ON public.practice_portal_confirmations TO service_role;
REVOKE ALL ON public.practice_portal_confirmations FROM PUBLIC, anon, authenticated;
ALTER TABLE public.practice_portal_confirmations ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_portal_confirmations_access_idx ON public.practice_portal_confirmations(access_id);
CREATE INDEX practice_portal_confirmations_session_idx ON public.practice_portal_confirmations(session_id);

-- Only service role calls this, after request schema/JWT/HMAC checks in the endpoint.
-- Each call is one transaction. Access row lock serializes login/read/confirmation/revocation.
CREATE FUNCTION public.practice_portal_command(p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE a public.practice_portal_access; s public.practice_portal_sessions; lim public.practice_portal_pin_attempts;
 site public.practice_workplaces; w public.practice_diary_weeks; total numeric; result jsonb; sid uuid; today date := (clock_timestamp() AT TIME ZONE 'Europe/Prague')::date;
BEGIN
 IF p_action='throttle' THEN
  INSERT INTO public.practice_portal_request_limits(key_hash,requests) VALUES(p_data->>'key_hash',1)
   ON CONFLICT(key_hash) DO UPDATE SET requests=CASE WHEN practice_portal_request_limits.window_started<=clock_timestamp()-interval '1 minute' THEN 1 ELSE practice_portal_request_limits.requests+1 END,
    window_started=CASE WHEN practice_portal_request_limits.window_started<=clock_timestamp()-interval '1 minute' THEN clock_timestamp() ELSE practice_portal_request_limits.window_started END
   RETURNING to_jsonb(requests<=30) INTO result;
  RETURN jsonb_build_object('ok',result);
 END IF;
 IF p_action IN ('generate','revoke','status') THEN
  SELECT * INTO site FROM public.practice_workplaces WHERE id=(p_data->>'workplace_id')::uuid;
  IF site.id IS NULL OR site.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=site.company_id AND archived_at IS NOT NULL)
   OR EXISTS(SELECT 1 FROM public.schools WHERE id=site.school_id AND is_demo) OR NOT public.school_module_active(site.school_id,'practice_diary') THEN RETURN jsonb_build_object('ok',false); END IF;
  -- No update/lock on existing site row. Advisory lock handles first-generation races.
  PERFORM pg_advisory_xact_lock(hashtextextended(site.id::text,0));
  SELECT * INTO a FROM public.practice_portal_access WHERE workplace_id=site.id FOR UPDATE;
  IF p_action='generate' THEN
   IF a.id IS NOT NULL AND a.revoked_at IS NULL THEN RETURN jsonb_build_object('ok',false); END IF;
   IF a.id IS NULL THEN
    INSERT INTO public.practice_portal_access(workplace_id,token_hash,pin_hash,created_by) VALUES(site.id,p_data->>'token_hash',p_data->>'pin_hash',(p_data->>'actor_id')::uuid) RETURNING * INTO a;
   ELSE
    UPDATE public.practice_portal_access SET token_hash=p_data->>'token_hash',pin_hash=p_data->>'pin_hash',created_by=(p_data->>'actor_id')::uuid,created_at=clock_timestamp(),expires_at=clock_timestamp()+interval '14 days',accepted_at=NULL,consent_version=NULL,revoked_at=NULL WHERE id=a.id RETURNING * INTO a;
   END IF;
   INSERT INTO public.practice_portal_audit(access_id,event,actor_id) VALUES(a.id,'generated',(p_data->>'actor_id')::uuid);
  ELSIF p_action='revoke' AND a.id IS NOT NULL THEN
   UPDATE public.practice_portal_access SET revoked_at=clock_timestamp() WHERE id=a.id;
   UPDATE public.practice_portal_sessions SET revoked_at=clock_timestamp() WHERE access_id=a.id AND revoked_at IS NULL;
   INSERT INTO public.practice_portal_audit(access_id,event,actor_id) VALUES(a.id,'revoked',(p_data->>'actor_id')::uuid);
   a.revoked_at:=clock_timestamp();
  END IF;
  RETURN jsonb_build_object('ok',true,'state',CASE WHEN a.id IS NULL THEN 'none' WHEN a.revoked_at IS NOT NULL THEN 'revoked' WHEN a.accepted_at IS NOT NULL THEN 'active' WHEN a.expires_at<=clock_timestamp() THEN 'expired' ELSE 'unused' END,'expires_at',a.expires_at);
 END IF;
 IF p_action IN ('open','login') THEN
  SELECT * INTO a FROM public.practice_portal_access WHERE token_hash=p_data->>'token_hash' FOR UPDATE;
  IF p_action='open' THEN
   INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'opened');
   RETURN jsonb_build_object('ok',true); -- always identical, no existence disclosure
  END IF;
  INSERT INTO public.practice_portal_pin_attempts(token_hash) VALUES(p_data->>'token_hash') ON CONFLICT DO NOTHING;
  SELECT * INTO lim FROM public.practice_portal_pin_attempts WHERE token_hash=p_data->>'token_hash' FOR UPDATE;
  IF lim.locked_until IS NOT NULL AND lim.locked_until<=clock_timestamp() THEN
   UPDATE public.practice_portal_pin_attempts SET failures=0,locked_until=NULL WHERE token_hash=lim.token_hash RETURNING * INTO lim;
  END IF;
  IF lim.locked_until>clock_timestamp() OR a.id IS NULL OR a.revoked_at IS NOT NULL OR (a.accepted_at IS NULL AND a.expires_at<=clock_timestamp()) OR a.pin_hash IS DISTINCT FROM p_data->>'pin_hash' THEN
   IF NOT COALESCE(lim.locked_until>clock_timestamp(),false) THEN
    UPDATE public.practice_portal_pin_attempts SET failures=least(failures+1,5),locked_until=CASE WHEN failures+1>=5 THEN clock_timestamp()+interval '10 minutes' ELSE NULL END,updated_at=clock_timestamp() WHERE token_hash=lim.token_hash;
   END IF;
   INSERT INTO public.practice_portal_audit(access_id,event) VALUES(a.id,'failure');
   RETURN jsonb_build_object('ok',false);
  END IF;
  SELECT * INTO site FROM public.practice_workplaces WHERE id=a.workplace_id;
  IF site.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=site.company_id AND archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.schools WHERE id=site.school_id AND is_demo) OR NOT public.school_module_active(site.school_id,'practice_diary') THEN RETURN jsonb_build_object('ok',false); END IF;
  UPDATE public.practice_portal_pin_attempts SET failures=0,locked_until=NULL,updated_at=clock_timestamp() WHERE token_hash=lim.token_hash;
  UPDATE public.practice_portal_access SET accepted_at=COALESCE(accepted_at,clock_timestamp()),consent_version=COALESCE(consent_version,'practice-portal-pin-2026-12-05') WHERE id=a.id;
  sid:=(p_data->>'session_id')::uuid;
  INSERT INTO public.practice_portal_sessions(id,access_id,nonce_hash) VALUES(sid,a.id,p_data->>'nonce_hash');
  INSERT INTO public.practice_portal_audit(access_id,session_id,event) VALUES(a.id,sid,'login');
  RETURN jsonb_build_object('ok',true,'workplace_name',site.name);
 END IF;
 SELECT * INTO s FROM public.practice_portal_sessions WHERE id=(p_data->>'session_id')::uuid;
 SELECT * INTO a FROM public.practice_portal_access WHERE id=s.access_id FOR UPDATE;
 SELECT * INTO s FROM public.practice_portal_sessions WHERE id=s.id FOR UPDATE;
 IF s.id IS NULL OR s.nonce_hash IS DISTINCT FROM p_data->>'nonce_hash' OR s.revoked_at IS NOT NULL OR a.revoked_at IS NOT NULL OR s.last_activity<=clock_timestamp()-interval '30 minutes' THEN RETURN jsonb_build_object('ok',false); END IF;
 IF p_action='logout' THEN
  UPDATE public.practice_portal_sessions SET revoked_at=clock_timestamp() WHERE id=s.id;
  INSERT INTO public.practice_portal_audit(access_id,session_id,event) VALUES(a.id,s.id,'logout');
  RETURN jsonb_build_object('ok',true);
 END IF;
 SELECT * INTO site FROM public.practice_workplaces WHERE id=a.workplace_id;
 IF site.id IS NULL OR site.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=site.company_id AND archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.schools WHERE id=site.school_id AND is_demo) OR NOT public.school_module_active(site.school_id,'practice_diary') THEN RETURN jsonb_build_object('ok',false); END IF;
 UPDATE public.practice_portal_sessions SET last_activity=clock_timestamp() WHERE id=s.id;
 IF p_action='students' THEN
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.name,t.id),'[]'::jsonb) INTO result FROM (
   SELECT DISTINCT p.student_id AS id,pr.full_name AS name,c.name AS class_name,p.valid_from,p.valid_to
   FROM public.practice_placements p JOIN public.profiles pr ON pr.id=p.student_id JOIN public.classes c ON c.id=p.class_id
   JOIN public.class_members m ON m.class_id=p.class_id AND m.user_id=p.student_id
   WHERE p.workplace_id=a.workplace_id AND p.school_id=site.school_id AND c.school_id=site.school_id AND p.ended_at IS NULL AND today BETWEEN p.valid_from AND p.valid_to
   AND NOT public.is_demo_user(p.student_id) AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=p.student_id)
   ORDER BY pr.full_name,p.student_id LIMIT 200
  )t;
  RETURN jsonb_build_object('ok',true,'students',result,'workplace_name',site.name);
 END IF;
 IF p_action='weeks' THEN
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.week_start DESC),'[]'::jsonb) INTO result FROM (
   SELECT dw.id,dw.week_start,dw.status,(SELECT jsonb_build_object('grade',cf.grade,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at) FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id) AS confirmation,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',e.id,'work_date',e.work_date,'time_from',e.time_from,'time_to',e.time_to,'hours',e.hours,'description',e.description) ORDER BY e.work_date,e.time_from),'[]'::jsonb) FROM public.practice_diary_entries e WHERE e.week_id=dw.id AND e.student_id=dw.student_id) AS entries
   FROM public.practice_diary_weeks dw JOIN public.practice_placements p ON p.id=dw.placement_id
   JOIN public.class_members m ON m.class_id=dw.class_id AND m.user_id=dw.student_id
   WHERE dw.student_id=(p_data->>'student_id')::uuid AND p.student_id=dw.student_id AND p.class_id=dw.class_id AND dw.school_id=site.school_id AND p.school_id=site.school_id
   AND p.workplace_id=a.workplace_id AND p.ended_at IS NULL AND today BETWEEN p.valid_from AND p.valid_to AND dw.week_start<=p.valid_to AND dw.week_start+6>=p.valid_from
   AND NOT public.is_demo_user(dw.student_id) AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=dw.student_id)
   ORDER BY dw.week_start DESC LIMIT 60
  )t;
  RETURN jsonb_build_object('ok',true,'weeks',result);
 END IF;
 IF p_action='confirm' THEN
  SELECT dw.* INTO w FROM public.practice_diary_weeks dw JOIN public.practice_placements p ON p.id=dw.placement_id
   JOIN public.class_members m ON m.class_id=dw.class_id AND m.user_id=dw.student_id
   WHERE dw.id=(p_data->>'week_id')::uuid AND dw.status='submitted' AND p.student_id=dw.student_id AND p.class_id=dw.class_id AND dw.school_id=site.school_id AND p.school_id=site.school_id
   AND p.workplace_id=a.workplace_id AND p.ended_at IS NULL AND today BETWEEN p.valid_from AND p.valid_to AND dw.week_start<=p.valid_to AND dw.week_start+6>=p.valid_from
   AND NOT public.is_demo_user(dw.student_id) AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=dw.student_id);
  IF w.id IS NULL OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id) THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT sum(hours) INTO total FROM public.practice_diary_entries WHERE week_id=w.id AND student_id=w.student_id;
  IF total IS NULL OR total<=0 OR total IS DISTINCT FROM (p_data->>'confirmed_hours')::numeric THEN RETURN jsonb_build_object('ok',false); END IF;
  INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,evaluation,responsible_name,confirmed_hours)
   VALUES(w.id,a.id,s.id,(p_data->>'grade')::smallint,p_data->>'evaluation',p_data->>'responsible_name',total) RETURNING to_jsonb(practice_portal_confirmations.*) INTO result;
  INSERT INTO public.practice_portal_audit(access_id,session_id,event,week_id,responsible_name) VALUES(a.id,s.id,'confirmation',w.id,p_data->>'responsible_name');
  RETURN jsonb_build_object('ok',true,'confirmation',result-'access_id'-'session_id'-'id'-'week_id');
 END IF;
 RETURN jsonb_build_object('ok',false);
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_portal_command(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.practice_portal_command(text,jsonb) TO service_role;