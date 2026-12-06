-- NÁVRH KE SCHVÁLENÍ — NESPUŠTĚNO.
-- Oprava nekonzistentního placementu z Č2.A na skutečnou členskou třídu Č3.A.
UPDATE public.practice_placements
SET class_id = 'ea31ecae-be78-457d-9376-62a5723b4b75'
WHERE id = '794a47e3-c4e2-4791-b666-43552ff7608c'
  AND student_id = 'fdcd46a5-08f2-450e-a004-d051013f1d6c'
  AND class_id = '40abff8f-8572-429b-96a4-cc9c1d94f9d6';
