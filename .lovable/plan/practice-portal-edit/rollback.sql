-- Rollback for 0159 (A3 + A6). Run as one transaction. Recorded edit history is dropped with the table;
-- entry values changed by workplaces stay as they are (no data rewrite).
BEGIN;
DO $rb$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.practice_diary_entry_validate()'::regprocedure) INTO def;
 def := regexp_replace(def, 'OR \(w\.status<>''draft'' AND NOT \(TG_OP=''UPDATE''.*?x\.new_absent=NEW\.absent\)\)\) THEN', 'OR w.status<>''draft'' THEN', 's');
 EXECUTE def;
 SELECT pg_get_functiondef('public.practice_portal_command_core(text,jsonb)'::regprocedure) INTO def;
 def := regexp_replace(def, ',\s*\(SELECT count\(\*\) FROM public\.practice_diary_weeks dw JOIN public\.practice_placements pp ON pp\.id=dw\.placement_id\s*WHERE dw\.student_id=p\.student_id AND pp\.workplace_id=a\.workplace_id AND dw\.status=''draft''.*?AS pocet_vracenych_tydnu', '', 's');
 def := regexp_replace(def, ',''workplace_edits'',\(SELECT COALESCE.*?WHERE x\.entry_id=e\.id\)\)', ')', 's');
 def := regexp_replace(def, ' IF p_action=''edit_day'' THEN.*?\n END IF;\n IF p_action=''confirm'' THEN', ' IF p_action=''confirm'' THEN', 's');
 IF position('edit_day' in def)>0 OR position('employer_edits' in def)>0 THEN RAISE EXCEPTION 'rollback pattern mismatch'; END IF;
 EXECUTE def;
END $rb$;
DROP TABLE public.practice_diary_entry_employer_edits;
COMMIT;
