import { describe, expect, it } from 'vitest';
import { pickInitialPortalWeek, pickInitialPortalClass, groupPortalStudentsByClass, filterPortalStudents } from './practice-portal-view';
import type { PortalStudent } from './practice-portal';
const w = (id: string, week_start: string, status: string, confirmation: unknown = null) => ({ id, week_start, status, confirmation }) as never;
const s = (class_name: string, pocet_cekajicich_tydnu = 0) => ({ class_name, pocet_cekajicich_tydnu }) as PortalStudent;
describe('portal view', () => {
  it('opens oldest waiting week', () => { expect(pickInitialPortalWeek([w('c','2026-12-14','submitted'), w('a','2026-11-30','draft'), w('b','2026-12-07','submitted')])?.id).toBe('b'); });
  it('falls back to newest week', () => { expect(pickInitialPortalWeek([w('a','2026-11-30','confirmed',{}), w('b','2026-12-07','draft')])?.id).toBe('b'); });
  it('groups by class', () => { const g = groupPortalStudentsByClass([{ class_name: 'Č3.B' }, { class_name: 'Č3.A' }, { class_name: 'Č3.A' }] as never); expect(g.map(x => [x.className, x.students.length])).toEqual([['Č3.A', 2], ['Č3.B', 1]]); });
  it('counts all waiting weeks per class, including several weeks for one student', () => {
    const groups = groupPortalStudentsByClass([s('Č2', 2), s('Č1'), s('Č2', 1), s('Č3')]);
    expect(groups.map(group => [group.className, group.pendingWeeks])).toEqual([['Č1', 0], ['Č2', 3], ['Č3', 0]]);
  });
  it('preselects the first class with waiting weeks', () => {
    expect(pickInitialPortalClass([s('Č1'), s('Č3', 1), s('Č2', 2)])).toBe('Č2');
  });
  it('falls back to the first class when nothing waits', () => {
    expect(pickInitialPortalClass([s('Č2'), s('Č1')])).toBe('Č1');
    expect(pickInitialPortalClass([])).toBeNull();
  });
  it('filters rotation and waiting or returned weeks only in the supplied class', () => {
    const students = [
      { ...s('Č1', 1), id: 'odd', rezim_rotace: 'liche' },
      { ...s('Č1'), id: 'even', rezim_rotace: 'sude', pocet_vracenych_tydnu: 2 },
      { ...s('Č1'), id: 'every', rezim_rotace: 'kazdy' },
    ] as PortalStudent[];
    expect(filterPortalStudents(students, 'liche').map(student => student.id)).toEqual(['odd']);
    expect(filterPortalStudents(students, 'sude').map(student => student.id)).toEqual(['even']);
    expect(filterPortalStudents(students, 'pending').map(student => student.id)).toEqual(['odd']);
    expect(filterPortalStudents(students, 'returned').map(student => student.id)).toEqual(['even']);
    expect(filterPortalStudents(students, 'all')).toHaveLength(3);
  });
});
