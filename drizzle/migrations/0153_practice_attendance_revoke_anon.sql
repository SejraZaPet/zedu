REVOKE ALL ON FUNCTION public.practice_attendance_grid(uuid,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_attendance_grid(uuid,date,date) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;