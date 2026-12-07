import type { PortalStudent, PortalWeek } from '@/lib/practice-portal';

/** Oldest week waiting for the workplace, otherwise the newest week. */
export function pickInitialPortalWeek(weeks: PortalWeek[]): PortalWeek | null {
  if (!weeks.length) return null;
  const byStart = [...weeks].sort((a, b) => a.week_start.localeCompare(b.week_start));
  return byStart.find(w => w.status === 'submitted' && !w.confirmation) ?? byStart[byStart.length - 1];
}

/** Groups already-sorted students by class, classes in Czech order. */
export function groupPortalStudentsByClass(students: PortalStudent[]) {
  const map = new Map<string, PortalStudent[]>();
  for (const s of students) { const k = s.class_name || 'Bez třídy'; map.set(k, [...(map.get(k) ?? []), s]); }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'cs')).map(([className, list]) => ({ className, students: list }));
}
