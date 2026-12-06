-- POUZE TEXTOVÝ NÁVRH, NESPOUŠTĚT AUTOMATICKY.
-- Č3.A již má období 30. 11. 2026–30. 6. 2027 z 09:11:54 UTC.
-- Tento návrh není nyní potřebný a existující řádek nepřepisuje.
-- Případné vložení jiného období/poznámky vyžaduje samostatné rozhodnutí Tyny.
-- Pod přihlášenou oprávněnou administrátorkou, pouze pokud pro třídu žádné období neexistuje:
INSERT INTO public.class_practice_periods
  (class_id, school_id, valid_from, valid_to, note, created_by)
SELECT
  'ea31ecae-be78-457d-9376-62a5723b4b75'::uuid,
  '17840203-9bd6-47fc-97c3-726c4da82667'::uuid,
  DATE '2026-11-30', DATE '2027-05-31', 'Praxe Č3.A',
  '4fbc5d51-172e-434a-a980-b52932f2bd9a'::uuid
WHERE NOT EXISTS (
  SELECT 1 FROM public.class_practice_periods
  WHERE class_id = 'ea31ecae-be78-457d-9376-62a5723b4b75'::uuid
);