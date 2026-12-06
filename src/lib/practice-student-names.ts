import { supabase } from "@/integrations/supabase/client";
import { compareStudents, formatStudentName, normalizeStudentName, type StudentNameLike } from "./student-name";

export type PracticeRosterRow = StudentNameLike & { student_id: string; display_name: string };
export type NamedPracticeRosterRow = ReturnType<typeof normalizeStudentName<PracticeRosterRow>>;

const rpc = (name: string, args: Record<string, unknown>) => (supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> }).rpc(name, args);

/** New membership-based roster: the server excludes staff and privileged roles. */
export async function loadClassPracticeRoster(classId: string): Promise<NamedPracticeRosterRow[]> {
  const result = await rpc("practice_class_student_roster", { p_class: classId });
  if (result.error) throw new Error("Žáky třídy se nepodařilo načíst.");
  return ((result.data ?? []) as PracticeRosterRow[]).map(normalizeStudentName).sort(compareStudents);
}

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
