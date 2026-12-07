import { describe, expect, it } from 'vitest';
import { pickInitialPortalWeek, groupPortalStudentsByClass } from './practice-portal-view';
const w = (id: string, week_start: string, status: string, confirmation: unknown = null) => ({ id, week_start, status, confirmation }) as never;
describe('portal view', () => {
  it('opens oldest waiting week', () => { expect(pickInitialPortalWeek([w('c','2026-12-14','submitted'), w('a','2026-11-30','draft'), w('b','2026-12-07','submitted')])?.id).toBe('b'); });
  it('falls back to newest week', () => { expect(pickInitialPortalWeek([w('a','2026-11-30','confirmed',{}), w('b','2026-12-07','draft')])?.id).toBe('b'); });
  it('groups by class', () => { const g = groupPortalStudentsByClass([{ class_name: 'Č3.B' }, { class_name: 'Č3.A' }, { class_name: 'Č3.A' }] as never); expect(g.map(x => [x.className, x.students.length])).toEqual([['Č3.A', 2], ['Č3.B', 1]]); });
});
