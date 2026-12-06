-- NÁVRH, NEAKTIVOVÁNO 6. 12. 2026.
-- Po samostatném schválení změny existujících funkcí obnoví vyloučení všech technických účtů náhledu.
-- Nemění tabulky, RLS, GRANT ani žádná data. CREATE OR REPLACE zachovává stávající oprávnění funkcí.
DO $restore_preview_exclusion$
DECLARE
 signatures constant text[]:=ARRAY[
  'public.practice_workplace_student_data(uuid)',
  'public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean)',
  'public.practice_assign_student_fields(uuid,uuid[],text)',
  'public.practice_class_student_roster(uuid)'
 ];
 signature text;
 definition text;
 requested_exception constant text:='AND TRUE';
 replacement constant text:='AND NOT public.is_preview_student(p.id)';
 occurrences integer;
BEGIN
 FOREACH signature IN ARRAY signatures LOOP
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;
  occurrences:=(length(definition)-length(replace(definition,requested_exception,'')))/length(requested_exception);
  IF occurrences<>1 THEN RAISE EXCEPTION 'Unexpected preview exception count for %: %',signature,occurrences; END IF;
  definition:=replace(definition,requested_exception,replacement);
  EXECUTE definition;
 END LOOP;
END $restore_preview_exclusion$;

-- Záložní vratný návrh: náhradou replacement -> requested_exception lze obnovit stav před touto změnou.
-- Před aplikací je nutné ověřit definice a funkční rollback test, zejména odmítnutí technického účtu
-- a beze změny přístup běžných žáků, Vedoucího OV, vedení a admina školy.
