-- NÁVRH návratu pouze nových objektů. NESPOUŠTĚT bez rozhodnutí a zálohy případné nové docházky.
BEGIN;
DROP FUNCTION public.practice_attendance_save(uuid,uuid,date,text);
DROP FUNCTION public.practice_attendance_grid(uuid,date,date);
DROP TABLE public.practice_attendance;
DROP FUNCTION public.practice_attendance_validate();
DROP FUNCTION public.practice_attendance_planned(uuid,uuid,date);
DROP FUNCTION public.practice_attendance_holiday(date);
DROP FUNCTION public.practice_attendance_readable(uuid,uuid);
DROP FUNCTION public.practice_attendance_writable(uuid);
NOTIFY pgrst,'reload schema';
COMMIT;
