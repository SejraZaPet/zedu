-- POUZE TEXTOVÝ NÁVRH – NEBYL SPUŠTĚN. Nejde o rekonstrukci neznámého starého řádku.
-- Hodnoty podle aktuálního zadání Tyny: Č3.A, 30. 11. 2026–31. 5. 2027, Praxe Č3.A.
-- Nejprve preferovat uložení přes oprávněné UI a ověření vráceného řádku.
-- SQL provést až po výslovném schválení. Nedotýká se předvoleb ani výjimek.
INSERT INTO public.class_practice_periods
  (class_id, school_id, valid_from, valid_to, note, created_by)
SELECT c.id, c.school_id, DATE '2026-11-30', DATE '2027-05-31',
       'Praxe Č3.A', '4fbc5d51-172e-434a-a980-b52932f2bd9a'::uuid
FROM public.classes c
WHERE c.id = 'ea31ecae-be78-457d-9376-62a5723b4b75'::uuid
  AND c.school_id = '17840203-9bd6-47fc-97c3-726c4da82667'::uuid
  AND EXISTS (SELECT 1 FROM public.class_practice_fields f WHERE f.class_id = c.id)
  AND NOT EXISTS (
    SELECT 1 FROM public.class_practice_periods p
    WHERE p.class_id = c.id AND p.valid_from = DATE '2026-11-30'
      AND p.valid_to = DATE '2027-05-31' AND p.note = 'Praxe Č3.A'
  )
RETURNING id, class_id, school_id, valid_from, valid_to, note, created_by;

-- Bez původních hodnot nenavrhovat INSERT individuálních výjimek ani UPDATE
-- ukončené předvolby: nejsou známá data, mode, cíloví žáci ani důvody výjimek.