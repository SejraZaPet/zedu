import type { SchoolDayOverride } from './school-days';

export interface CzPublicHoliday { date: string; title: string }

function checkYear(year: number): void {
  if (!Number.isInteger(year) || year < 1900 || year > 9998) throw new RangeError('Expected year 1900–9998');
}

/** Gregorian computus (Meeus/Jones/Butcher); UTC used only for civil-date arithmetic. */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = (h + l - 7 * m + 114) % 31 + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const FIXED = [
  ['01-01', 'Den obnovy samostatného českého státu / Nový rok'],
  ['05-01', 'Svátek práce'], ['05-08', 'Den vítězství'],
  ['07-05', 'Den slovanských věrozvěstů Cyrila a Metoděje'],
  ['07-06', 'Den upálení mistra Jana Husa'], ['09-28', 'Den české státnosti'],
  ['10-28', 'Den vzniku samostatného československého státu'],
  ['11-17', 'Den boje za svobodu a demokracii a Mezinárodní den studentstva'],
  ['12-24', 'Štědrý den'], ['12-25', '1. svátek vánoční'], ['12-26', '2. svátek vánoční'],
] as const;

/** All 13 Czech public days off; no school vacations or weekend shifting. */
export function getCzPublicHolidays(year: number): CzPublicHoliday[] {
  checkYear(year);
  const sunday = easterSunday(year);
  const offset = (days: number) => {
    const date = new Date(sunday);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  return [
    ...FIXED.map(([day, title]) => ({ date: `${year}-${day}`, title })),
    { date: offset(-2), title: 'Velký pátek' },
    { date: offset(1), title: 'Velikonoční pondělí' },
  ].sort((a, b) => a.date.localeCompare(b.date));
}

/** Pure drafts for Sept 1–Aug 31 inclusive; stable draft IDs are NOT database UUIDs.
 * A later persistence adapter must assign UUIDs and deduplicate existing presets.
 */
export function presetCzSchoolYear(school_id: string, startYear: number): SchoolDayOverride[] {
  checkYear(startYear);
  const from = `${startYear}-09-01`;
  const to = `${startYear + 1}-08-31`;
  return [...getCzPublicHolidays(startYear), ...getCzPublicHolidays(startYear + 1)]
    .filter(holiday => holiday.date >= from && holiday.date <= to)
    .map(holiday => ({
      id: `cz_preset:${school_id}:${holiday.date}`, school_id, kind: 'public_holiday',
      title: holiday.title, date_from: holiday.date, date_to: holiday.date,
      scope: 'school', targets: [], source: 'cz_preset',
    }));
}