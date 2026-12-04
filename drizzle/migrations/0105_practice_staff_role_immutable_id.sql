CREATE OR REPLACE FUNCTION public.school_staff_roles_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.id, NEW.school_id, NEW.user_id, NEW.role_kind, NEW.class_id, NEW.field_key, NEW.valid_from, NEW.granted_by, NEW.created_at)
       IS DISTINCT FROM
       (OLD.id, OLD.school_id, OLD.user_id, OLD.role_kind, OLD.class_id, OLD.field_key, OLD.valid_from, OLD.granted_by, OLD.created_at) THEN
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
END $function$;