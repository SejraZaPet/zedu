import type { RotationDay, RotationPreset } from "./practice-rotations";

export interface DiaryDefaultEntry {
  time_from: string;
  time_to: string;
  created_at: string;
  updated_at: string;
}

export function defaultDiaryTimes(entries: readonly DiaryDefaultEntry[]) {
  const latest = [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.updated_at.localeCompare(a.updated_at))[0];
  return latest
    ? { from: latest.time_from.slice(0, 5), to: latest.time_to.slice(0, 5) }
    : { from: "07:00", to: "15:00" };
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
  if (currentCount + files.length > 3) throw new Error("K jednomu uložení dne lze vybrat nejvýše 3 fotky.");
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
