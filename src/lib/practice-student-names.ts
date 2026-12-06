import { supabase } from "@/integrations/supabase/client";
import { compareStudents, formatStudentName, normalizeStudentName, type StudentNameLike } from "./student-name";

export type PracticeRosterRow = StudentNameLike & { student_id: string; display_name: string };
export type NamedPracticeRosterRow = ReturnType<typeof normalizeStudentName<PracticeRosterRow>>;

/** Adds authorized profile name fields to the legacy roster and sorts it once. */
export async function loadPracticeRoster(roster: PracticeRosterRow[]): Promise<NamedPracticeRosterRow[]> {
  const ids = [...new Set(roster.map(row => row.student_id))];
  const profiles = ids.length
    ? await supabase.from("profiles").select("id,first_name,last_name,email").in("id", ids)
    : { data: [], error: null };
  if (profiles.error) throw new Error("Jména žáků se nepodařilo načíst.");
  const byId = new Map((profiles.data ?? []).map(profile => [profile.id, profile]));
  return roster.map(row => normalizeStudentName(byId.get(row.student_id)
    ? { ...row, ...byId.get(row.student_id) }
    : row)).sort(compareStudents);
}

export function practiceRosterNameMap(roster: NamedPracticeRosterRow[]): Record<string, string> {
  return Object.fromEntries(roster.map(row => [row.student_id, formatStudentName(row)]));
}
