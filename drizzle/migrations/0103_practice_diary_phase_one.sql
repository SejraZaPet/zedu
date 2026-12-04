-- 1) Modul pro školu s časovačem (zapisuje jen Bezli admin)
CREATE TABLE public.school_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  module text NOT NULL CHECK (module IN ('practice_diary')),
  enabled boolean NOT NULL DEFAULT false,
  active_from timestamptz,
  active_to timestamptz,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, module),
  CONSTRAINT sm_range CHECK (active_to IS NULL OR active_from IS NULL OR active_to > active_from)
);
CREATE INDEX school_modules_updated_by_idx ON public.school_modules (updated_by);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_modules TO authenticated;
GRANT ALL ON public.school_modules TO service_role;
ALTER TABLE public.school_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY sm_select ON public.school_modules FOR SELECT TO authenticated
  USING ((select public.is_admin()) OR public.is_school_leadership(school_id, (select auth.uid())));
CREATE POLICY sm_insert ON public.school_modules FOR INSERT TO authenticated
  WITH CHECK ((select public.is_admin()) AND updated_by = (select auth.uid()));
CREATE POLICY sm_update ON public.school_modules FOR UPDATE TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()) AND updated_by = (select auth.uid()));
CREATE POLICY sm_delete ON public.school_modules FOR DELETE TO authenticated
  USING ((select public.is_admin()));
CREATE POLICY demo_guard_school_modules ON public.school_modules AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())))
  WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- 2) Obor praxe třídy (bez řádku = bez praxe; existující třídy proto zůstanou bez praxe)
CREATE TABLE public.class_practice_fields (
  class_id uuid PRIMARY KEY REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (field_key IN ('hotelnictvi','kombinovane_lyceum','vyrobce_potravin','kuchar_cisnik','podnikani','ekonomika')),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cpf_school_field_idx ON public.class_practice_fields (school_id, field_key);
CREATE INDEX cpf_updated_by_idx ON public.class_practice_fields (updated_by);

-- 3) Třídní a vedoucí OV s platností a historií
CREATE TABLE public.school_staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_kind text NOT NULL CHECK (role_kind IN ('class_teacher','practice_lead')),
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  field_key text CHECK (field_key IN ('hotelnictvi','kombinovane_lyceum','vyrobce_potravin','kuchar_cisnik','podnikani','ekonomika')),
  valid_from date NOT NULL DEFAULT current_date,
  valid_to date,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ssr_range CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CONSTRAINT ssr_shape CHECK (
       (role_kind = 'class_teacher' AND class_id IS NOT NULL AND field_key IS NULL)
    OR (role_kind = 'practice_lead' AND field_key IS NOT NULL AND class_id IS NULL))
);
CREATE INDEX ssr_school_kind_idx ON public.school_staff_roles (school_id, role_kind);
CREATE INDEX ssr_user_idx ON public.school_staff_roles (user_id);
CREATE INDEX ssr_class_idx ON public.school_staff_roles (class_id) WHERE class_id IS NOT NULL;
CREATE INDEX ssr_granted_by_idx ON public.school_staff_roles (granted_by);
CREATE UNIQUE INDEX ssr_one_open_class_teacher ON public.school_staff_roles (class_id)
  WHERE role_kind = 'class_teacher' AND valid_to IS NULL;
CREATE UNIQUE INDEX ssr_one_open_lead_per_user ON public.school_staff_roles (school_id, field_key, user_id)
  WHERE role_kind = 'practice_lead' AND valid_to IS NULL;

-- 4) Období praxe třídy
CREATE TABLE public.class_practice_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  valid_from date NOT NULL,
  valid_to date,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cpp_range CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX cpp_class_range_idx ON public.class_practice_periods (class_id, valid_from, valid_to);
CREATE INDEX cpp_school_idx ON public.class_practice_periods (school_id);
CREATE INDEX cpp_created_by_idx ON public.class_practice_periods (created_by);

-- 5) Výjimka žáka
CREATE TABLE public.student_practice_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('include','exclude')),
  valid_from date NOT NULL,
  valid_to date,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT spo_range CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX spo_student_idx ON public.student_practice_overrides (student_id, valid_from, valid_to);
CREATE INDEX spo_class_idx ON public.student_practice_overrides (class_id);
CREATE INDEX spo_school_idx ON public.student_practice_overrides (school_id);
CREATE INDEX spo_created_by_idx ON public.student_practice_overrides (created_by);

-- 6) Pomocné funkce (SECURITY DEFINER, pevný search_path)
CREATE OR REPLACE FUNCTION public.school_module_active(_school_id uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM school_modules m
     WHERE m.school_id = _school_id AND m.module = _module AND m.enabled
       AND (m.active_from IS NULL OR now() >= m.active_from)
       AND (m.active_to IS NULL OR now() < m.active_to))
$$;

CREATE OR REPLACE FUNCTION public.practice_class_active(_class_id uuid, _day date DEFAULT current_date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM classes c
      JOIN class_practice_fields f ON f.class_id = c.id
      JOIN class_practice_periods p ON p.class_id = c.id
     WHERE c.id = _class_id AND c.school_id IS NOT NULL
       AND public.school_module_active(c.school_id, 'practice_diary')
       AND p.valid_from <= _day AND (p.valid_to IS NULL OR p.valid_to >= _day))
$$;

CREATE OR REPLACE FUNCTION public.practice_student_active(_student_id uuid, _class_id uuid, _day date DEFAULT current_date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH o AS (
    SELECT mode FROM student_practice_overrides
     WHERE student_id = _student_id AND class_id = _class_id
       AND valid_from <= _day AND (valid_to IS NULL OR valid_to >= _day)
  )
  SELECT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = _class_id AND m.user_id = _student_id)
     AND NOT EXISTS (SELECT 1 FROM o WHERE mode = 'exclude')
     AND (public.practice_class_active(_class_id, _day)
          OR (EXISTS (SELECT 1 FROM o WHERE mode = 'include')
              AND EXISTS (SELECT 1 FROM classes c JOIN class_practice_fields f ON f.class_id = c.id
                           WHERE c.id = _class_id
                             AND public.school_module_active(c.school_id, 'practice_diary'))))
$$;

CREATE OR REPLACE FUNCTION public.is_practice_lead_for_class(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM class_practice_fields f
      JOIN school_staff_roles r ON r.school_id = f.school_id AND r.field_key = f.field_key
     WHERE f.class_id = _class_id AND r.user_id = _user_id AND r.role_kind = 'practice_lead'
       AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date))
$$;

CREATE OR REPLACE FUNCTION public.is_class_homeroom_teacher(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM school_staff_roles r
     WHERE r.class_id = _class_id AND r.user_id = _user_id AND r.role_kind = 'class_teacher'
       AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date))
$$;

-- Správa praxe třídy: Bezli admin, vedení školy, vedoucí OV oboru třídy
CREATE OR REPLACE FUNCTION public.practice_can_manage_class(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = 'admin')
      OR EXISTS (SELECT 1 FROM classes c WHERE c.id = _class_id
                  AND public.is_school_leadership(c.school_id, _user_id))
      OR public.is_practice_lead_for_class(_class_id, _user_id)
$$;

-- Docházka (bez hodnocení): navíc třídní
CREATE OR REPLACE FUNCTION public.practice_can_view_attendance(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.practice_can_manage_class(_class_id, _user_id)
      OR public.is_class_homeroom_teacher(_class_id, _user_id)
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY[
    'school_module_active(uuid, text)', 'practice_class_active(uuid, date)',
    'practice_student_active(uuid, uuid, date)', 'is_practice_lead_for_class(uuid, uuid)',
    'is_class_homeroom_teacher(uuid, uuid)', 'practice_can_manage_class(uuid, uuid)',
    'practice_can_view_attendance(uuid, uuid)'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM public, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- 7) Validační triggery
CREATE OR REPLACE FUNCTION public.class_practice_fields_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER class_practice_fields_validate BEFORE INSERT OR UPDATE ON public.class_practice_fields
  FOR EACH ROW EXECUTE FUNCTION public.class_practice_fields_validate();

CREATE OR REPLACE FUNCTION public.school_staff_roles_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.school_id, NEW.user_id, NEW.role_kind, NEW.class_id, NEW.field_key, NEW.valid_from, NEW.granted_by, NEW.created_at)
       IS DISTINCT FROM
       (OLD.school_id, OLD.user_id, OLD.role_kind, OLD.class_id, OLD.field_key, OLD.valid_from, OLD.granted_by, OLD.created_at) THEN
      RAISE EXCEPTION 'U přiřazení lze měnit jen konec platnosti';
    END IF;
    IF OLD.valid_to IS NOT NULL AND NEW.valid_to IS DISTINCT FROM OLD.valid_to THEN
      RAISE EXCEPTION 'Ukončené přiřazení nelze měnit';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = NEW.user_id AND p.school_id = NEW.school_id) THEN
    RAISE EXCEPTION 'Učitel nepatří do této školy';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = NEW.user_id AND r.role IN ('teacher','school_admin')) THEN
    RAISE EXCEPTION 'Přiřadit lze jen učitele';
  END IF;
  IF NEW.class_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.id = NEW.class_id AND c.school_id = NEW.school_id) THEN
    RAISE EXCEPTION 'Třída nepatří do této školy';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER school_staff_roles_validate BEFORE INSERT OR UPDATE ON public.school_staff_roles
  FOR EACH ROW EXECUTE FUNCTION public.school_staff_roles_validate();

CREATE OR REPLACE FUNCTION public.practice_class_rows_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  IF NOT EXISTS (SELECT 1 FROM class_practice_fields f WHERE f.class_id = NEW.class_id) THEN
    RAISE EXCEPTION 'Třída nemá zvolený obor praxe';
  END IF;
  IF TG_TABLE_NAME = 'student_practice_overrides'
     AND NOT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = NEW.class_id AND m.user_id = NEW.student_id) THEN
    RAISE EXCEPTION 'Žák není členem třídy';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER class_practice_periods_validate BEFORE INSERT OR UPDATE ON public.class_practice_periods
  FOR EACH ROW EXECUTE FUNCTION public.practice_class_rows_validate();
CREATE TRIGGER student_practice_overrides_validate BEFORE INSERT OR UPDATE ON public.student_practice_overrides
  FOR EACH ROW EXECUTE FUNCTION public.practice_class_rows_validate();

-- 8) GRANT + RLS + demo
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_practice_fields TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_staff_roles TO authenticated;          -- bez DELETE: historie
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_practice_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_practice_overrides TO authenticated;
GRANT ALL ON public.class_practice_fields, public.school_staff_roles,
             public.class_practice_periods, public.student_practice_overrides TO service_role;
ALTER TABLE public.class_practice_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_practice_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_practice_overrides ENABLE ROW LEVEL SECURITY;

-- obor: čte vedení/admin + vedoucí OV a třídní třídy; zapisuje jen admin školy a Bezli admin
CREATE POLICY cpf_select ON public.class_practice_fields FOR SELECT TO authenticated
  USING (public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY cpf_insert ON public.class_practice_fields FOR INSERT TO authenticated
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND updated_by = (select auth.uid()));
CREATE POLICY cpf_update ON public.class_practice_fields FOR UPDATE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND updated_by = (select auth.uid()));
CREATE POLICY cpf_delete ON public.class_practice_fields FOR DELETE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));

-- přiřazení rolí: čte vlastní řádky, vedení a admin; zapisuje admin školy a Bezli admin
CREATE POLICY ssr_select ON public.school_staff_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_admin())
         OR public.is_school_leadership(school_id, (select auth.uid())));
CREATE POLICY ssr_insert ON public.school_staff_roles FOR INSERT TO authenticated
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND granted_by = (select auth.uid()));
CREATE POLICY ssr_update ON public.school_staff_roles FOR UPDATE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
  WITH CHECK ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));

-- období a výjimky: čte i třídní; zapisuje vedení, admin a vedoucí OV oboru
CREATE POLICY cpp_select ON public.class_practice_periods FOR SELECT TO authenticated
  USING (public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY cpp_insert ON public.class_practice_periods FOR INSERT TO authenticated
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())) AND created_by = (select auth.uid()));
CREATE POLICY cpp_update ON public.class_practice_periods FOR UPDATE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())))
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())));
CREATE POLICY cpp_delete ON public.class_practice_periods FOR DELETE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())));

CREATE POLICY spo_select ON public.student_practice_overrides FOR SELECT TO authenticated
  USING (student_id = (select auth.uid()) OR public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY spo_insert ON public.student_practice_overrides FOR INSERT TO authenticated
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())) AND created_by = (select auth.uid()));
CREATE POLICY spo_update ON public.student_practice_overrides FOR UPDATE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())))
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())));
CREATE POLICY spo_delete ON public.student_practice_overrides FOR DELETE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())));

CREATE POLICY demo_guard_class_practice_fields ON public.class_practice_fields AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_school_staff_roles ON public.school_staff_roles AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_class_practice_periods ON public.class_practice_periods AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_student_practice_overrides ON public.student_practice_overrides AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- 9) Přehled práv pro dlaždice (jen čtení, demo účty dostanou prázdno)
CREATE OR REPLACE FUNCTION public.my_practice_access()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Nepřihlášený uživatel'; END IF;
  IF public.is_demo_user(u) THEN
    RETURN jsonb_build_object('managed_class_ids','[]'::jsonb,'attendance_class_ids','[]'::jsonb,
      'lead_field_keys','[]'::jsonb,'leadership_school_ids','[]'::jsonb,'student_class_ids','[]'::jsonb);
  END IF;
  RETURN jsonb_build_object(
    'leadership_school_ids', COALESCE((SELECT jsonb_agg(DISTINCT s.id) FROM schools s
        WHERE public.is_school_leadership(s.id, u) AND public.school_module_active(s.id,'practice_diary')), '[]'::jsonb),
    'lead_field_keys', COALESCE((SELECT jsonb_agg(DISTINCT jsonb_build_object('school_id', r.school_id, 'field_key', r.field_key))
         FROM school_staff_roles r WHERE r.user_id = u AND r.role_kind = 'practice_lead'
         AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date)), '[]'::jsonb),
    'managed_class_ids', COALESCE((SELECT jsonb_agg(f.class_id) FROM class_practice_fields f
        WHERE public.practice_can_manage_class(f.class_id, u)
          AND public.school_module_active(f.school_id,'practice_diary')), '[]'::jsonb),
    'attendance_class_ids', COALESCE((SELECT jsonb_agg(f.class_id) FROM class_practice_fields f
        WHERE public.practice_can_view_attendance(f.class_id, u)
          AND public.school_module_active(f.school_id,'practice_diary')), '[]'::jsonb),
    'student_class_ids', COALESCE((SELECT jsonb_agg(m.class_id) FROM class_members m
        WHERE m.user_id = u AND public.practice_student_active(u, m.class_id, current_date)), '[]'::jsonb)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_practice_access() TO authenticated, service_role;