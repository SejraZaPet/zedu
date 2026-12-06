import { supabase } from "@/integrations/supabase/client";
import { loadAttendanceGrid } from "./practice-attendance";
import { summarizeLimitedPractice } from "./practice-teacher";
/** Attendance-only source; no grades, attachments, contacts or employer queries. */
export async function loadLimitedPracticeDiary(classId: string, from: string, to: string) {
  const [result, roster] = await Promise.all([
    supabase.rpc("practice_diary_attendance", { p_class: classId, p_from: from, p_to: to }),
    loadAttendanceGrid(classId, from, from),
  ]);
  if (result.error) throw new Error("Stavy týdnů a hodiny se nepodařilo načíst. Zkontrolujte období.");
  const allowed = new Set(roster.map(s => s.student_id));
  return { rows: summarizeLimitedPractice((result.data ?? []).filter(row => allowed.has(row.student_id))), roster };
}
