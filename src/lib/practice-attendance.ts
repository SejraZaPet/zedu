import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
export type AttendanceCell = Database["public"]["Functions"]["practice_attendance_grid"]["Returns"][number];
export type AttendanceStatus = "P" | "N" | "O";
export type DiaryAttendanceStatus = "P" | "N";
export const nextAttendanceStatus = (status: string | null): AttendanceStatus => status === "P" ? "N" : status === "N" ? "O" : "P";
const manualStatus = (status: string | null): AttendanceStatus | null => status === "P" || status === "N" || status === "O" ? status : null;
const diaryStatus = (status: string | null): DiaryAttendanceStatus | null => status === "P" || status === "N" ? status : null;
export function attendanceCellState(cell: Pick<AttendanceCell, "planned" | "status" | "diary_status" | "diary_from" | "diary_to" | "diary_hours" | "diary_absent">) {
  const manual = manualStatus(cell.status);
  if (cell.planned && manual) return { status: manual, source: "manual" as const, from: null, to: null, hours: null };
  const diary = diaryStatus(cell.diary_status);
  if (cell.planned && !manual && diary) return { status: diary, source: "diary" as const, from: cell.diary_from, to: cell.diary_to, hours: cell.diary_hours };
  return { status: null, source: "none" as const, from: null, to: null, hours: null };
}
export function attendanceCounts(cells: readonly AttendanceCell[]) {
  const counts = { confirmed: { P: 0, N: 0, O: 0 }, diary: { P: 0, N: 0, O: 0 } };
  for (const cell of cells) {
    const state = attendanceCellState(cell);
    if (state.status) counts[state.source === "manual" ? "confirmed" : "diary"][state.status]++;
  }
  return counts;
}
export function diaryConfirmationCandidates(cells: readonly AttendanceCell[]) {
  return cells.filter(cell => cell.planned && cell.can_write && !manualStatus(cell.status) && diaryStatus(cell.diary_status));
}
export function attendanceError(error: { code?: string; message?: string } | null): string {
  if (error?.code === "42501") return "Docházku se nepodařilo uložit. Zapisovat smí pouze třídní této třídy nebo vedení školy.";
  if (error?.code === "23514") return "Docházku se nepodařilo uložit. Žák není ve třídě nebo v tento den nemá praxi. Obnovte přehled.";
  return "Uložení docházky se nepodařilo potvrdit. Obnovte přehled před dalším pokusem.";
}
export async function loadAttendanceGrid(classId: string, from: string, to: string) {
  const rows: AttendanceCell[] = [];
  for (let offset = 0; ; offset += 500) {
    const result = await supabase.rpc("practice_attendance_grid", { p_class: classId, p_from: from, p_to: to }).range(offset, offset + 499);
    if (result.error) throw new Error("Docházku se nepodařilo načíst. Obnovte přehled.");
    rows.push(...(result.data ?? []));
    if ((result.data?.length ?? 0) < 500) return rows;
  }
}
const dayAfter = (day: string, amount: number) => new Date(Date.parse(`${day}T12:00:00Z`) + amount * 86400000).toISOString().slice(0, 10);
export async function loadAttendanceRange(classId: string, from: string, to: string) {
  const rows: AttendanceCell[] = [];
  for (let start = from; start <= to;) {
    const end = dayAfter(start, 30) < to ? dayAfter(start, 30) : to;
    rows.push(...await loadAttendanceGrid(classId, start, end));
    start = dayAfter(start, 31);
  }
  return rows;
}
export async function saveAttendance(cell: AttendanceCell, status: AttendanceStatus): Promise<void> {
  if (!cell.planned || !cell.can_write) throw new Error("Tento den nelze upravit.");
  const result = await supabase.rpc("practice_attendance_save", { p_class: cell.class_id, p_student: cell.student_id, p_day: cell.day, p_status: status });
  if (result.error) throw new Error(attendanceError(result.error));
  const row = result.data;
  if (!row?.id || row.class_id !== cell.class_id || row.student_id !== cell.student_id || row.day !== cell.day || row.status !== status) throw new Error(attendanceError(null));
  const read = await supabase.from("practice_attendance").select("id,class_id,student_id,day,status").eq("id", row.id).single();
  if (read.error || read.data?.class_id !== cell.class_id || read.data?.student_id !== cell.student_id || read.data?.day !== cell.day || read.data?.status !== status) throw new Error(attendanceError(read.error));
}
