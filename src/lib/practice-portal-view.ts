import type { PortalStudent, PortalWeek } from '@/lib/practice-portal';

export type PortalStudentFilter = 'all' | 'pending' | 'returned' | 'liche' | 'sude';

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
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'cs')).map(([className, list]) => ({
    className,
    students: list,
    pendingWeeks: list.reduce((sum, student) => sum + (student.pocet_cekajicich_tydnu ?? 0), 0),
  }));
}

export function filterPortalStudents(students: PortalStudent[], filter: PortalStudentFilter): PortalStudent[] {
  if (filter === 'pending') return students.filter(student => (student.pocet_cekajicich_tydnu ?? 0) > 0);
  if (filter === 'returned') return students.filter(student => (student.pocet_vracenych_tydnu ?? 0) > 0);
  if (filter === 'liche' || filter === 'sude') return students.filter(student => student.rezim_rotace === filter);
  return students;
}

/** First class with waiting weeks, otherwise the first class in Czech order. */
export function pickInitialPortalClass(students: PortalStudent[]): string | null {
  const groups = groupPortalStudentsByClass(students);
  return (groups.find(group => group.pendingWeeks > 0) ?? groups[0])?.className ?? null;
}
