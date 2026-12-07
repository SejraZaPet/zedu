import { addDays, format, parseISO } from "date-fns";
import { generateRotationDays, isoWeekStart, type RotationDay, type RotationPreset } from "./practice-rotations";

export interface DiaryDefaultEntry {
  time_from: string;
  time_to: string;
  absent?: boolean;
  created_at: string;
  updated_at: string;
}

function latestDiaryEntry<T extends DiaryDefaultEntry>(entries: readonly T[]) {
  return [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.updated_at.localeCompare(a.updated_at))[0];
}

export function defaultDiaryTimes(entries: readonly DiaryDefaultEntry[]) {
  const latest = latestDiaryEntry(entries.filter(entry => !entry.absent));
  return latest
    ? { from: latest.time_from.slice(0, 5), to: latest.time_to.slice(0, 5) }
    : { from: "07:00", to: "15:00" };
}

/** Prefill for empty days only: the class period's default time (OV setting) covering the week, else the student's last times. */
export function weekDefaultTimes(weekStart: string, periods: readonly { valid_from: string; valid_to: string | null; default_start_time?: string | null; default_end_time?: string | null }[], entries: readonly DiaryDefaultEntry[]) {
  const weekEnd = addDaysIso(weekStart, 6);
  const period = periods.filter(p => p.default_start_time && p.default_end_time && p.valid_from <= weekEnd && (!p.valid_to || p.valid_to >= weekStart)).sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0];
  return period ? { from: period.default_start_time!.slice(0, 5), to: period.default_end_time!.slice(0, 5) } : defaultDiaryTimes(entries);
}
const addDaysIso = (iso: string, days: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

export function diaryEditorDirty(
  current: { from: string; to: string; description: string; absent: boolean; pendingPhotos: number },
  saved: { from: string; to: string; description: string; absent: boolean },
) {
  return current.pendingPhotos > 0 || current.absent !== saved.absent || current.from !== saved.from || current.to !== saved.to || current.description !== saved.description;
}

export function diarySubmissionCounts(recorded: number, planned: number) {
  const total = Math.max(recorded, planned);
  return { recorded, planned: total, missing: Math.max(0, total - recorded) };
}

export function missingPlannedDiaryDays(days: readonly Pick<RotationDay, "date" | "planned">[], entries: readonly { work_date: string }[]) {
  const filled = new Set(entries.map(entry => entry.work_date));
  return days.filter(day => day.planned && !filled.has(day.date));
}

export function studentDiaryWeekStarts(savedWeeks: readonly string[], currentWeek?: string) {
  return [...new Set([...savedWeeks, ...(currentWeek ? [currentWeek] : [])])].sort((a, b) => b.localeCompare(a));
}

export function studentDiaryOfferedWeekStarts(input: Omit<Parameters<typeof generateRotationDays>[0], "from" | "to"> & {
  today: string;
  savedWeeks: readonly string[];
  placements: readonly { class_id: string; valid_from: string; ended_at: string | null }[];
}) {
  const currentWeek = isoWeekStart(input.today);
  const placementStart = input.placements
    .filter(placement => placement.class_id === input.classId && !placement.ended_at)
    .map(placement => placement.valid_from).sort()[0];
  if (!placementStart) return studentDiaryWeekStarts(input.savedWeeks, currentWeek);

  const periodStart = input.periods?.map(period => period.valid_from).sort()[0];
  const oldestWeek = format(addDays(parseISO(currentWeek), -60 * 7), "yyyy-MM-dd");
  const from = [placementStart, periodStart ?? placementStart, oldestWeek].sort().at(-1) ?? placementStart;
  const to = format(addDays(parseISO(currentWeek), 6), "yyyy-MM-dd");
  if (from > to) return studentDiaryWeekStarts(input.savedWeeks, currentWeek);

  const plannedWeeks = generateRotationDays({ ...input, from, to })
    .filter(day => day.planned).map(day => day.week_start);
  return studentDiaryWeekStarts([...input.savedWeeks, ...plannedWeeks], currentWeek);
}

export function studentDiaryDays(days: readonly RotationDay[], entries: readonly { work_date: string }[]) {
  const recorded = new Set(entries.map(entry => entry.work_date));
  return days.filter(day => day.planned || recorded.has(day.date));
}

export function sumDiaryHours(entries: readonly { hours: number | null; absent?: boolean }[]) {
  return Math.round(entries.filter(entry => !entry.absent).reduce((sum, entry) => sum + (entry.hours ?? 0), 0) * 100) / 100;
}

export function validateDiaryPhotoSelection(currentCount: number, files: readonly Pick<File, "type" | "size">[]) {
  if (currentCount + files.length > 3) throw new Error("K jednomu dni lze přiložit nejvýše 3 fotky.");
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Vyber fotku JPEG, PNG nebo WebP.");
    if (file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error("Každá fotka musí mít velikost od 1 bajtu do 10 MiB.");
  }
}

const weekdayNames = ["", "Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
export function practicePresetLabel(preset: Pick<RotationPreset, "week_parity" | "fixed_block">) {
  if (preset.fixed_block) return "Pevný blok";
  if (preset.week_parity === "odd") return "Liché týdny";
  if (preset.week_parity === "even") return "Sudé týdny";
  return "Každý týden";
}

export function practiceWeekdaysLabel(preset: Pick<RotationPreset, "weekdays">) {
  return preset.weekdays.map(day => weekdayNames[day]).filter(Boolean).join(", ");
}
