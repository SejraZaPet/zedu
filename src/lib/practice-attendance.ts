import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
export type AttendanceCell = Database["public"]["Functions"]["practice_attendance_grid"]["Returns"][number];
export type AttendanceStatus = "P" | "N" | "O";
export type DiaryAttendanceStatus = "P" | "N";
export type DiaryConfirmation = "confirmed" | "pending" | null;
export const nextAttendanceStatus = (status: string | null): AttendanceStatus => status === "P" ? "N" : status === "N" ? "O" : "P";
const manualStatus = (status: string | null): AttendanceStatus | null => status === "P" || status === "N" || status === "O" ? status : null;
const diaryStatus = (status: string | null): DiaryAttendanceStatus | null => status === "P" || status === "N" ? status : null;
const confirmation = (value: string | null): DiaryConfirmation => value === "confirmed" || value === "pending" ? value : null;
export function attendanceCellState(cell: { planned: boolean; status: string | null; diary_status?: string | null; diary_from?: string | null; diary_to?: string | null; diary_hours?: number | null; diary_absent?: boolean | null; diary_confirmation?: string | null }) {
  const manual = manualStatus(cell.status);
  const confirmed = confirmation(cell.diary_confirmation);
  if (cell.planned && manual) return { status: manual, source: "manual" as const, confirmation: confirmed, from: null, to: null, hours: null };
  const diary = diaryStatus(cell.diary_status);
  if (cell.planned && !manual && diary && confirmed) return { status: diary, source: "diary" as const, confirmation: confirmed, from: cell.diary_from, to: cell.diary_to, hours: cell.diary_hours };
  return { status: null, source: "none" as const, confirmation: null, from: null, to: null, hours: null };
}
export function attendanceCounts(cells: readonly AttendanceCell[]) {
  const counts = { confirmed: { P: 0, N: 0, O: 0 }, pending: { P: 0, N: 0, O: 0 } };
  for (const cell of cells) {
    const state = attendanceCellState(cell);
    if (state.status && state.confirmation) counts[state.confirmation][state.status]++;
  }
  return counts;
}
export function attendanceError(error: { code?: string; message?: string } | null): string {
  if (error?.code === "42501") return "Opravu docházky smí provést pouze vedoucí oboru, vedení nebo admin školy.";
  if (error?.code === "23514") return "Opravu se nepodařilo uložit. Zkontrolujte plánovaný den a důvod v délce 3–500 znaků.";
  return "Opravu docházky se nepodařilo potvrdit. Obnovte přehled před dalším pokusem.";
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
export async function saveAttendance(cell: AttendanceCell, status: AttendanceStatus, reason: string): Promise<void> {
  const trimmed = reason.trim();
  if (!cell.planned || !cell.can_write || cell.diary_confirmation !== "confirmed") throw new Error("Opravit lze pouze den potvrzený pracovištěm.");
  if (trimmed.length < 3 || trimmed.length > 500) throw new Error("Uveďte krátký důvod opravy (3–500 znaků).");
  const result = await supabase.rpc("practice_attendance_save", { p_class: cell.class_id, p_student: cell.student_id, p_day: cell.day, p_status: status, p_reason: trimmed });
  if (result.error) throw new Error(attendanceError(result.error));
  const row = result.data?.[0];
  if (!row?.id || row.class_id !== cell.class_id || row.student_id !== cell.student_id || row.day !== cell.day || row.status !== status || row.correction_reason !== trimmed) throw new Error(attendanceError(null));
  const read = await supabase.from("practice_attendance").select("id,class_id,student_id,day,status,correction_reason").eq("id", row.id).single();
  if (read.error || read.data?.class_id !== cell.class_id || read.data?.student_id !== cell.student_id || read.data?.day !== cell.day || read.data?.status !== status || read.data?.correction_reason !== trimmed) throw new Error(attendanceError(read.error));
}

/** Monday (YYYY-MM-DD) of the latest week that has any diary-derived or manual day; null when none. */
export function latestAttendanceWeek(cells: readonly { day: string; status: string | null; diary_status?: string | null }[]): string | null {
  let last: string | null = null;
  for (const c of cells) if ((c.status || c.diary_status) && (!last || c.day > last)) last = c.day;
  if (!last) return null;
  const d = new Date(`${last}T12:00:00Z`); const shift = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - shift * 86400000).toISOString().slice(0, 10);
}
