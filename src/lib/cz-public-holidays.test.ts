import { describe, expect, it } from 'vitest';
import { getCzPublicHolidays, presetCzSchoolYear } from './cz-public-holidays';
import { getSchoolDayState } from './school-days';

describe('Czech public holidays', () => {
  it.each([
    [2026, '2026-04-03', '2026-04-06'],
    [2027, '2027-03-26', '2027-03-29'],
    [2028, '2028-04-14', '2028-04-17'],
  ])('computes Good Friday and Easter Monday for %i', (year, friday, monday) => {
    const holidays = getCzPublicHolidays(year);
    expect(holidays.find(h => h.title === 'Velký pátek')?.date).toBe(friday);
    expect(holidays.find(h => h.title === 'Velikonoční pondělí')?.date).toBe(monday);
    expect(holidays).toHaveLength(13);
    expect(new Set(holidays.map(h => h.date)).size).toBe(13);
  });
  it('contains all fixed Czech holidays without shifting weekends', () => {
    expect(getCzPublicHolidays(2026).filter(h => !['Velký pátek', 'Velikonoční pondělí'].includes(h.title)).map(h => h.date)).toEqual([
      '2026-01-01', '2026-05-01', '2026-05-08', '2026-07-05', '2026-07-06',
      '2026-09-28', '2026-10-28', '2026-11-17', '2026-12-24', '2026-12-25', '2026-12-26',
    ]);
  });
  it('presets Sept 2026–Aug 2027, only public holidays, marked cz_preset', () => {
    const presets = presetCzSchoolYear('school-a', 2026);
    expect(presets.map(h => h.date_from)).toEqual([
      '2026-09-28', '2026-10-28', '2026-11-17', '2026-12-24', '2026-12-25', '2026-12-26',
      '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-08', '2027-07-05', '2027-07-06',
    ]);
    expect(presets.every(h => h.source === 'cz_preset' && h.kind === 'public_holiday' && h.scope === 'school' && h.targets.length === 0 && h.date_from === h.date_to)).toBe(true);
    expect(presets.some(h => h.kind === 'holiday')).toBe(false);
  });
  it('is deterministic and school-scoped, and drafts work with day logic', () => {
    const presets = presetCzSchoolYear('school-a', 2026);
    expect(presetCzSchoolYear('school-a', 2026)).toEqual(presets);
    expect(new Set(presets.map(h => h.id)).size).toBe(13);
    expect(presetCzSchoolYear('school-b', 2026)[0]?.id).not.toBe(presets[0]?.id);
    expect(getSchoolDayState(presets, { school_id: 'school-a', date: '2027-03-26' }).status).toBe('off');
    expect(getSchoolDayState(presets, { school_id: 'school-b', date: '2027-03-26' }).status).toBe('normal');
  });
  it.each([NaN, 2026.5, 0, 10000])('rejects invalid year %s', year => {
    expect(() => getCzPublicHolidays(year)).toThrow(RangeError);
    expect(() => presetCzSchoolYear('school-a', year)).toThrow(RangeError);
  });
});