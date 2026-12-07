import { matchesSearch } from "./picker-search";
import { compareStudents, normalizeStudentName, type StudentNameLike } from "./student-name";

export interface WorkplaceStudent extends StudentNameLike { student_id: string; class_id: string; class_name: string; name: string; field_key: string | null; period_to: string | null }
export interface WorkplaceAssignment { id: string; student_id: string; class_id: string; workplace_id: string; valid_from: string; valid_to: string; ended_at: string | null; class_name?: string | null; first_name?: string | null; last_name?: string | null; email?: string | null }
export interface WorkplaceOption { id: string; name: string; field_keys: string[] }
export interface WorkplaceActionCapabilities { end: boolean; move: boolean }
export interface WorkplaceStudentData { students: WorkplaceStudent[]; placements: WorkplaceAssignment[]; workplaces: WorkplaceOption[]; capabilities?: WorkplaceActionCapabilities }
export const emptyWorkplaceData = (): WorkplaceStudentData => ({ students: [], placements: [], workplaces: [] });
export const workplaceActionCapabilities = (data?: WorkplaceStudentData): WorkplaceActionCapabilities => ({ end: data?.capabilities?.end === true, move: data?.capabilities?.move === true });
export const workplaceActionError = () => "Akci se nepodařilo provést, zkuste to znovu.";
export const overlapsWorkplace = (a: WorkplaceAssignment, from: string, to: string) => !a.ended_at && a.valid_from <= to && a.valid_to >= from;
export function workplaceCandidates(data: WorkplaceStudentData, fields: string[], classes: string[], search: string, onlyUnassigned: boolean, from: string, to: string): WorkplaceStudent[] {
  // Apply the teacher's class choice before deduplicating students in several classes.
  const matching = data.students.filter(s => !!s.field_key && fields.includes(s.field_key) && (!classes.length || classes.includes(s.class_id))).map(normalizeStudentName);
  const byStudent = new Map<string, WorkplaceStudent>();
  for (const student of matching) {
    const current = byStudent.get(student.student_id);
    if (!current || student.class_id.localeCompare(current.class_id) < 0) byStudent.set(student.student_id, student);
  }
  return [...byStudent.values()].filter(s => matchesSearch(search, s.name) && (!onlyUnassigned || !data.placements.some(a => a.student_id === s.student_id && overlapsWorkplace(a, from, to)))).sort(compareStudents);
}
export function placementClassMismatch(data: WorkplaceStudentData, placement: WorkplaceAssignment): boolean {
  return !data.students.some(s => s.student_id === placement.student_id && s.class_id === placement.class_id);
}
export function schoolYearEnd(today: string): string {
  const year = Number(today.slice(0, 4));
  return `${Number(today.slice(5, 7)) >= 9 ? year + 1 : year}-08-31`;
}
export function defaultWorkplaceEnd(today: string, students: WorkplaceStudent[]): string {
  const ends = students.map(s => s.period_to).filter((end): end is string => !!end && end >= today).sort();
  return ends[0] ?? schoolYearEnd(today);
}
/** Default "from" for new assignments: start of the class practice period covering today, else the next upcoming one, else today. */
export function defaultWorkplaceStart(today: string, periods: { valid_from: string; valid_to: string | null }[]): string {
  const sorted = [...periods].sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  const current = sorted.filter(p => p.valid_from <= today && (!p.valid_to || p.valid_to >= today)).pop();
  if (current) return current.valid_from;
  return sorted.find(p => p.valid_from > today)?.valid_from ?? today;
}
export function workplaceConflicts(data: WorkplaceStudentData, selected: string[], from: string, to: string): WorkplaceAssignment[] {
  return data.placements.filter(a => selected.includes(a.student_id) && overlapsWorkplace(a, from, to));
}
export function workplaceMoveTargets(data: WorkplaceStudentData, student: WorkplaceStudent, currentWorkplaceId: string, assignableFields: string[]): WorkplaceOption[] {
  if (!student.field_key || !assignableFields.includes(student.field_key)) return [];
  return data.workplaces.filter(w => w.id !== currentWorkplaceId && w.field_keys.includes(student.field_key as string));
}