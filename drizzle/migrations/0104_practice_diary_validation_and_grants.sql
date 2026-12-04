CREATE OR REPLACE FUNCTION public.practice_class_rows_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  IF NOT EXISTS (SELECT 1 FROM class_practice_fields f WHERE f.class_id = NEW.class_id) THEN
    RAISE EXCEPTION 'Třída nemá zvolený obor praxe';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.student_practice_overrides_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  IF NOT EXISTS (SELECT 1 FROM class_practice_fields f WHERE f.class_id = NEW.class_id) THEN
    RAISE EXCEPTION 'Třída nemá zvolený obor praxe';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = NEW.class_id AND m.user_id = NEW.student_id) THEN
    RAISE EXCEPTION 'Žák není členem třídy';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER student_practice_overrides_validate ON public.student_practice_overrides;
CREATE TRIGGER student_practice_overrides_validate BEFORE INSERT OR UPDATE ON public.student_practice_overrides
  FOR EACH ROW EXECUTE FUNCTION public.student_practice_overrides_validate();

REVOKE EXECUTE ON FUNCTION public.practice_class_rows_validate() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.student_practice_overrides_validate() FROM public, anon, authenticated;
REVOKE DELETE ON public.school_staff_roles FROM authenticated;
REVOKE ALL ON public.school_modules, public.class_practice_fields, public.school_staff_roles,
  public.class_practice_periods, public.student_practice_overrides FROM anon;