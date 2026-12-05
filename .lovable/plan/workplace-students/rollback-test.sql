-- Isolated localhost PostgreSQL only. Entire fixture ends in ROLLBACK.
BEGIN;
CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
CREATE TABLE profiles(id uuid PRIMARY KEY,school_id uuid,first_name text,last_name text);
CREATE TABLE classes(id uuid PRIMARY KEY,school_id uuid,name text);
CREATE TABLE user_roles(user_id uuid,role text);
CREATE TABLE class_members(class_id uuid,user_id uuid);
CREATE TABLE class_practice_fields(class_id uuid,school_id uuid,field_key text);
CREATE TABLE student_practice_fields(class_id uuid,student_id uuid,field_key text);
CREATE TABLE class_practice_periods(class_id uuid,valid_from date,valid_to date);
CREATE TABLE preview_students(student_id uuid);
CREATE TABLE practice_companies(id uuid PRIMARY KEY,school_id uuid,archived_at timestamptz);
CREATE TABLE practice_workplaces(id uuid PRIMARY KEY,school_id uuid,company_id uuid,name text,field_keys text[],archived_at timestamptz);
CREATE TABLE practice_placements(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),school_id uuid,class_id uuid,student_id uuid,workplace_id uuid,valid_from date,valid_to date,note text NOT NULL DEFAULT '',ended_at timestamptz,created_by uuid DEFAULT auth.uid(),created_at timestamptz DEFAULT now());
CREATE TABLE practice_rotation_presets(class_id uuid,student_id uuid,valid_from date,valid_to date,ended_at timestamptz);
CREATE TABLE staff(user_id uuid,school_id uuid,class_id uuid,field_key text,kind text);
CREATE FUNCTION is_demo_user(p uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT p='00000000-0000-4000-8000-000000000009'::uuid$$;
CREATE FUNCTION school_module_active(p uuid,m text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT coalesce(current_setting('test.module_active',true),'true')<>'false'$$;
CREATE FUNCTION is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=auth.uid() AND role='admin')$$;
CREATE FUNCTION is_school_leadership(p uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM staff WHERE user_id=u AND school_id=p AND kind='leadership')$$;
CREATE FUNCTION practice_employer_fields(p uuid) RETURNS text[] LANGUAGE sql STABLE AS $$SELECT coalesce(array_agg(field_key),ARRAY[]::text[]) FROM staff WHERE user_id=auth.uid() AND school_id=p AND kind='lead'$$;
CREATE FUNCTION is_class_homeroom_teacher(c uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM staff WHERE user_id=u AND class_id=c AND kind='homeroom')$$;
CREATE FUNCTION practice_student_field(p_class uuid,p_student uuid) RETURNS text LANGUAGE sql STABLE AS $$SELECT COALESCE((SELECT field_key FROM student_practice_fields WHERE class_id=p_class AND student_id=p_student),(SELECT min(field_key) FROM class_practice_fields WHERE class_id=p_class HAVING count(*)=1))$$;
-- Existing production validator definition is copied without changes below.
CREATE OR REPLACE FUNCTION public.practice_rotation_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_school uuid; v_fields text[];
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'ended_at') IS DISTINCT FROM (to_jsonb(OLD)-'ended_at') OR OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
  NEW.ended_at:=now(); RETURN NEW;
 END IF;
 IF NEW.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Nový záznam nesmí být ukončen'; END IF;
 SELECT c.school_id INTO v_school FROM public.classes c WHERE c.id=NEW.class_id;
 SELECT array_agg(f.field_key) INTO v_fields FROM public.class_practice_fields f WHERE f.class_id=NEW.class_id;
 IF v_school IS NULL OR v_fields IS NULL OR v_school<>NEW.school_id THEN RAISE EXCEPTION 'Třída nemá obor praxe nebo patří do jiné školy'; END IF;
 IF NEW.student_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=NEW.class_id AND m.user_id=NEW.student_id) THEN RAISE EXCEPTION 'Žák není členem třídy'; END IF;
 IF TG_TABLE_NAME='practice_rotation_presets' THEN
  IF cardinality(NEW.weekdays)<>(SELECT count(DISTINCT d) FROM unnest(NEW.weekdays)d) THEN RAISE EXCEPTION 'Dny nesmějí být duplicitní'; END IF;
  IF NEW.fixed_block AND (NEW.week_parity<>'all' OR NEW.weekdays<>ARRAY[1,2,3,4,5,6,7]) THEN RAISE EXCEPTION 'Pevný blok zahrnuje všechny dny bez parity'; END IF;
  PERFORM 1 FROM public.classes WHERE id=NEW.class_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_rotation_presets p WHERE p.class_id=NEW.class_id AND p.student_id IS NOT DISTINCT FROM NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Předvolby pro stejný cíl se překrývají; nejprve ukončete původní'; END IF;
 ELSIF TG_TABLE_NAME='practice_placements' THEN
  IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id WHERE w.id=NEW.workplace_id AND w.school_id=NEW.school_id AND w.field_keys && v_fields AND w.archived_at IS NULL AND c.archived_at IS NULL) THEN RAISE EXCEPTION 'Pracoviště není aktivní ve škole a oboru třídy'; END IF;
  PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.student_id=NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Žák již má pracoviště v tomto období'; END IF;
 END IF;
 RETURN NEW;
END $function$;
CREATE TRIGGER existing_validator BEFORE INSERT OR UPDATE ON practice_placements FOR EACH ROW EXECUTE FUNCTION practice_rotation_validate();
INSERT INTO classes VALUES('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Č1'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Cizí');
INSERT INTO class_practice_fields VALUES('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','kuchar_cisnik'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','ekonomika');
INSERT INTO practice_companies VALUES('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',null);
INSERT INTO practice_workplaces VALUES('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Kuchyně',ARRAY['kuchar_cisnik'],null),('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Cizí obor',ARRAY['ekonomika'],null);
INSERT INTO profiles SELECT ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'20000000-0000-4000-8000-000000000001','Žák',i::text FROM generate_series(1,151)i;
INSERT INTO class_members SELECT '10000000-0000-4000-8000-000000000001',id FROM profiles;
INSERT INTO user_roles SELECT id,'user' FROM profiles;
INSERT INTO staff VALUES('00000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',null,null,'leadership'),('00000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001',null,'kuchar_cisnik','lead'),('00000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',null,'homeroom');
INSERT INTO profiles VALUES('60000000-0000-4000-8000-000000000999','20000000-0000-4000-8000-000000000002','Cizí','Žák');
INSERT INTO user_roles VALUES('60000000-0000-4000-8000-000000000999','user');
INSERT INTO class_members VALUES('10000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000999');
\i /dev-server/.lovable/plan/workplace-students/functions.sql
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$DECLARE n int; ids uuid[]; BEGIN
 SELECT array_agg(('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid) INTO ids FROM generate_series(1,150)i;
 BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',array_fill('50000000-0000-4000-8000-000000000151'::uuid,ARRAY[501]),'2026-12-05','2027-06-30',false); RAISE EXCEPTION '501 accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Vyberte 1 až 500%' THEN RAISE; END IF; END;
 n:=public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',ids,'2026-12-05','2027-06-30',false);
 IF n<>150 THEN RAISE EXCEPTION '150 students failed'; END IF;
 IF jsonb_array_length(public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001')->'placements')<>150 THEN RAISE EXCEPTION 'readback failed'; END IF;
 BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',ids,'2026-12-05','2027-06-30',true); RAISE EXCEPTION 'move accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Přesun se zachováním%' THEN RAISE; END IF; END;
 BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000002',ARRAY['50000000-0000-4000-8000-000000000151']::uuid[],'2026-12-05','2027-06-30',false); RAISE EXCEPTION 'wrong field accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Žák nemá odpovídající%' THEN RAISE; END IF; END;
 BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',ARRAY['50000000-0000-4000-8000-000000000151','60000000-0000-4000-8000-000000000999']::uuid[],'2026-12-05','2027-06-30',false); RAISE EXCEPTION 'foreign accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Žák není dostupný%' THEN RAISE; END IF; END;
 IF jsonb_array_length(public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001')->'placements')<>150 THEN RAISE EXCEPTION 'atomic rollback failed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN IF jsonb_array_length(public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001')->'students')<>151 THEN RAISE EXCEPTION 'lead access failed'; END IF; END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$BEGIN IF jsonb_array_length(public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001')->'students')<>151 THEN RAISE EXCEPTION 'homeroom access failed'; END IF; END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000009',true);
DO $$BEGIN BEGIN PERFORM public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'demo accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Přiřazování žáků není dostupné%' THEN RAISE; END IF; END; END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000009',true);
DO $$BEGIN BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',ARRAY['50000000-0000-4000-8000-000000000151']::uuid[],'2026-12-05','2027-06-30',false); RAISE EXCEPTION 'demo write accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Přiřazování žáků není dostupné%' THEN RAISE; END IF; END; END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true),set_config('test.module_active','false',true);
DO $$BEGIN BEGIN PERFORM public.practice_assign_students_to_workplace('40000000-0000-4000-8000-000000000001',ARRAY['50000000-0000-4000-8000-000000000151']::uuid[],'2026-12-05','2027-06-30',false); RAISE EXCEPTION 'expired write accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Pracoviště není dostupné%' THEN RAISE; END IF; END; END$$;
SELECT set_config('test.module_active','true',true);
RESET ROLE;
DO $$BEGIN
 IF has_function_privilege('anon','practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean)','execute') THEN RAISE EXCEPTION 'anon access'; END IF;
 IF has_table_privilege('anon','practice_placements','select') THEN RAISE EXCEPTION 'anon select'; END IF;
 BEGIN UPDATE practice_placements SET valid_to='2026-12-04' WHERE student_id='50000000-0000-4000-8000-000000000001'; RAISE EXCEPTION 'existing trigger unexpectedly allowed shortening'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Historický záznam lze pouze ukončit%' THEN RAISE; END IF; END;
 IF (SELECT count(*) FROM practice_placements WHERE ended_at IS NULL)<>150 THEN RAISE EXCEPTION 'move changed originals'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$DECLARE a uuid; BEGIN
 SELECT (public.practice_workplace_student_data('20000000-0000-4000-8000-000000000001')->'placements'->0->>'id')::uuid INTO a;
 PERFORM public.practice_end_workplace_student(a);
END$$;
RESET ROLE;
DO $$BEGIN IF (SELECT count(*) FROM practice_placements WHERE ended_at IS NOT NULL)<>1 OR (SELECT count(*) FROM practice_placements)<>150 THEN RAISE EXCEPTION 'end lost history'; END IF; END$$;
ROLLBACK;
