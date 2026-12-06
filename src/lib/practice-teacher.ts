import type { PracticeAccess } from "./practice-permissions";
import { isoWeekStart } from "./practice-rotations";

export function canManagePracticeEmployers(role: string | null, access: PracticeAccess) {
  return role !== "rodic" && role !== "user" && (access.lead_field_keys.length > 0 || access.leadership_school_ids.length > 0);
}
export function practiceTeacherTabs(access: PracticeAccess, classId: string, homeroomIds: readonly string[]) {
  const manage = access.managed_class_ids.includes(classId);
  const allowed = manage || access.attendance_class_ids.includes(classId);
  return { diary: allowed, attendance: allowed && (!manage || homeroomIds.includes(classId) || access.leadership_school_ids.length > 0), settings: manage };
}
export function practiceTeacherDefaultTab(access: PracticeAccess, classId: string, homeroomIds: readonly string[]) {
  const tabs = practiceTeacherTabs(access, classId, homeroomIds);
  return !tabs.settings && tabs.attendance ? "attendance" : "diary";
}
export function pendingPracticeCounts(rows: readonly { class_id: string; reviewed: boolean }[]) {
  const counts: Record<string, number> = {};
  for (const row of rows) if (!row.reviewed) counts[row.class_id] = (counts[row.class_id] ?? 0) + 1;
  return counts;
}
export function summarizeLimitedPractice(rows: readonly { student_id: string; work_date: string; hours: number; status: string; absent?: boolean; confirmation_state?: string }[]) {
  const students = new Map<string, { student_id: string; hours: number; absences: Set<string>; weeks: Map<string, string> }>();
  for (const row of rows) {
    const summary = students.get(row.student_id) ?? { student_id: row.student_id, hours: 0, absences: new Set<string>(), weeks: new Map<string, string>() };
    if (row.confirmation_state === "confirmed") {
      if (row.absent) summary.absences.add(row.work_date);
      else summary.hours += Number(row.hours);
    }
    summary.weeks.set(isoWeekStart(row.work_date), row.status);
    students.set(row.student_id, summary);
  }
  return [...students.values()].map(row => ({ ...row, absences: row.absences.size }));
}
