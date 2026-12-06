import { matchesSearch } from "./picker-search";
import { compareStudents, normalizeStudentName, type StudentNameLike } from "./student-name";

export interface WorkplaceStudent extends StudentNameLike { student_id: string; class_id: string; class_name: string; name: string; field_key: string | null; period_to: string | null }
export interface WorkplaceAssignment { id: string; student_id: string; class_id: string; workplace_id: string; valid_from: string; valid_to: string; ended_at: string | null }
export interface WorkplaceOption { id: string; name: string; field_keys: string[] }
export interface WorkplaceStudentData { students: WorkplaceStudent[]; placements: WorkplaceAssignment[]; workplaces: WorkplaceOption[] }
export const emptyWorkplaceData = (): WorkplaceStudentData => ({ students: [], placements: [], workplaces: [] });
export const overlapsWorkplace = (a: WorkplaceAssignment, from: string, to: string) => !a.ended_at && a.valid_from <= to && a.valid_to >= from;
export function workplaceCandidates(data: WorkplaceStudentData, fields: string[], classes: string[], search: string, onlyUnassigned: boolean, from: string, to: string): WorkplaceStudent[] {
  // Several matching classes are valid: choose the same stable class as the RPC.
  const matching = data.students.filter(s => !!s.field_key && fields.includes(s.field_key)).map(normalizeStudentName);
  const byStudent = new Map<string, WorkplaceStudent>();
  for (const student of matching) {
    const current = byStudent.get(student.student_id);
    if (!current || student.class_id.localeCompare(current.class_id) < 0) byStudent.set(student.student_id, student);
  }
  return [...byStudent.values()].filter(s => (!classes.length || classes.includes(s.class_id)) && matchesSearch(search, s.name) && (!onlyUnassigned || !data.placements.some(a => a.student_id === s.student_id && overlapsWorkplace(a, from, to)))).sort(compareStudents);
}
export function schoolYearEnd(today: string): string {
  const year = Number(today.slice(0, 4));
  return `${Number(today.slice(5, 7)) >= 9 ? year + 1 : year}-08-31`;
}
export function defaultWorkplaceEnd(today: string, students: WorkplaceStudent[]): string {
  const ends = students.map(s => s.period_to).filter((end): end is string => !!end && end >= today).sort();
  return ends[0] ?? schoolYearEnd(today);
}
export function workplaceConflicts(data: WorkplaceStudentData, selected: string[], from: string, to: string): WorkplaceAssignment[] {
  return data.placements.filter(a => selected.includes(a.student_id) && overlapsWorkplace(a, from, to));
}