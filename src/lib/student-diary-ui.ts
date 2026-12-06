import type { RotationDay, RotationPreset } from "./practice-rotations";

export interface DiaryDefaultEntry {
  time_from: string;
  time_to: string;
  minor_declared?: boolean;
  created_at: string;
  updated_at: string;
}

function latestDiaryEntry<T extends DiaryDefaultEntry>(entries: readonly T[]) {
  return [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.updated_at.localeCompare(a.updated_at))[0];
}

export function defaultDiaryTimes(entries: readonly DiaryDefaultEntry[]) {
  const latest = latestDiaryEntry(entries);
  return latest
    ? { from: latest.time_from.slice(0, 5), to: latest.time_to.slice(0, 5) }
    : { from: "07:00", to: "15:00" };
}

export function defaultDiaryMinor(entries: readonly DiaryDefaultEntry[]) {
  return latestDiaryEntry(entries)?.minor_declared ?? false;
}

export function diaryEditorDirty(
  current: { from: string; to: string; description: string; minor: boolean; pendingPhotos: number },
  saved: { from: string; to: string; description: string; minor: boolean },
) {
  return current.pendingPhotos > 0 || current.from !== saved.from || current.to !== saved.to || current.description !== saved.description || current.minor !== saved.minor;
}

export function diarySubmissionCounts(recorded: number, planned: number) {
  const total = Math.max(recorded, planned);
  return { recorded, planned: total, missing: Math.max(0, total - recorded) };
}

export function diarySubmissionWarning(missing: number) {
  if (missing <= 0) return "";
  const days = missing === 1 ? "den" : missing < 5 ? "dny" : "dnů";
  return `Chybí ${missing} ${days}. Po odeslání týden zamkne a už nic nedoplníš.`;
}

export function studentDiaryWeekStarts(savedWeeks: readonly string[], currentWeek?: string) {
  return [...new Set([...savedWeeks, ...(currentWeek ? [currentWeek] : [])])].sort((a, b) => b.localeCompare(a));
}

export function studentDiaryDays(days: readonly RotationDay[], entries: readonly { work_date: string }[]) {
  const recorded = new Set(entries.map(entry => entry.work_date));
  return days.filter(day => day.planned || recorded.has(day.date));
}

export function sumDiaryHours(entries: readonly { hours: number | null }[]) {
  return Math.round(entries.reduce((sum, entry) => sum + (entry.hours ?? 0), 0) * 100) / 100;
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
