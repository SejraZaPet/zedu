-- POUZE NÁVRH PRO TYNINO SCHVÁLENÍ. NEBYL SPUŠTĚN.
-- Přednost má uložení přes UI a ověření, že se po obnovení období zobrazí.
-- Autor je přihlášená administrátorka při této kontrole; v případě jiného
-- schváleného autora je třeba uvést jeho skutečné profiles.id.
INSERT INTO public.class_practice_periods
  (class_id, school_id, valid_from, valid_to, created_by)
SELECT c.id, c.school_id, DATE '2026-11-30', DATE '2027-08-31',
       '4fbc5d51-172e-434a-a980-b52932f2bd9a'::uuid
FROM public.classes c
WHERE c.id = 'ea31ecae-be78-457d-9376-62a5723b4b75'::uuid
  AND c.school_id = '17840203-9bd6-47fc-97c3-726c4da82667'::uuid
  AND NOT EXISTS (
    SELECT 1 FROM public.class_practice_periods p
    WHERE p.class_id = c.id
      AND p.valid_from = DATE '2026-11-30'
      AND p.valid_to = DATE '2027-08-31'
  )
RETURNING id, class_id, school_id, valid_from, valid_to;
