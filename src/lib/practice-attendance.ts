import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
export type AttendanceCell = Database["public"]["Functions"]["practice_attendance_grid"]["Returns"][number];
export type AttendanceStatus = "P" | "N" | "O";
export const nextAttendanceStatus = (status: string | null): AttendanceStatus => status === "P" ? "N" : status === "N" ? "O" : "P";
export function attendanceCounts(cells: readonly Pick<AttendanceCell, "planned" | "status">[]) {
  const counts = { P: 0, N: 0, O: 0 };
  for (const cell of cells) if (cell.planned && (cell.status === "P" || cell.status === "N" || cell.status === "O")) counts[cell.status]++;
  return counts;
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
export async function saveAttendance(cell: AttendanceCell, status: AttendanceStatus): Promise<void> {
  if (!cell.planned || !cell.can_write) throw new Error("Tento den nelze upravit.");
  const result = await supabase.rpc("practice_attendance_save", { p_class: cell.class_id, p_student: cell.student_id, p_day: cell.day, p_status: status });
  if (result.error) throw new Error(attendanceError(result.error));
  const row = result.data;
  if (!row?.id || row.class_id !== cell.class_id || row.student_id !== cell.student_id || row.day !== cell.day || row.status !== status) throw new Error(attendanceError(null));
  const read = await supabase.from("practice_attendance").select("id,class_id,student_id,day,status").eq("id", row.id).single();
  if (read.error || read.data?.class_id !== cell.class_id || read.data?.student_id !== cell.student_id || read.data?.day !== cell.day || read.data?.status !== status) throw new Error(attendanceError(read.error));
}
