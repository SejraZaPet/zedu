/** Pure calendar rules only: no reads, writes, permissions or schedule mutation. */
export type SchoolDayKind = 'holiday' | 'director_day' | 'public_holiday' | 'distance' | 'other_off' | 'class_away';
export type SchoolDayStatus = 'normal' | 'distance' | 'off';
export type SchoolDayTarget =
  | { class_id: string; group_id?: never; class_slot_id?: never }
  | { group_id: string; class_id?: never; class_slot_id?: never }
  | { class_slot_id: string; class_id?: never; group_id?: never };

export interface SchoolDayOverride {
  id: string;
  school_id: string;
  kind: SchoolDayKind;
  title: string;
  note?: string | null;
  date_from: string;
  date_to: string;
  scope: 'school' | 'classes';
  targets: readonly SchoolDayTarget[];
  time_from?: string | null;
  time_to?: string | null;
  source: 'manual' | 'cz_preset';
}

/** Memberships must be scoped to this school's authorized roster by the caller. */
export interface SchoolDayMember {
  student_id: string;
  class_ids: readonly string[];
  group_ids: readonly string[];
}

export interface SchoolDayContext {
  school_id: string;
  /** YYYY-MM-DD is already a Prague civil date; instants require Z/an offset. */
  date: string | Date;
  class_id?: string;
  group_id?: string;
  class_slot_id?: string;
  /** For a pupil, pass that pupil; for a mixed class/group, pass its full roster. */
  members?: readonly SchoolDayMember[];
}

export interface SchoolDayState {
  /** Off only if all supplied members are off; a mixed group's lesson remains. */
  status: SchoolDayStatus;
  date: string;
  overrides: readonly SchoolDayOverride[];
  partial_day: boolean;
  partial_attendance: boolean;
  /** School events, not excused/unexcused absences. */
  away_student_ids: readonly string[];
  member_states: readonly { student_id: string; status: SchoolDayStatus }[];
}

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
});

function civilDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Expected YYYY-MM-DD');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new RangeError('Invalid calendar date');
  }
  return value;
}

export function pragueDate(value: string | Date): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return civilDate(value);
  if (typeof value === 'string' && !/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new RangeError('An instant must include a timezone');
  }
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid instant');
  const parts = formatter.formatToParts(date);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function minutes(value: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(value) && value !== '24:00' && value !== '24:00:00') {
    throw new RangeError('Expected HH:mm (optional :00 seconds)');
  }
  const [hours, mins] = value.split(':').map(Number);
  return hours * 60 + mins;
}

function timeRange(from?: string | null, to?: string | null): [number, number] {
  if (!!from !== !!to) throw new RangeError('Both time boundaries are required');
  const start = from ? minutes(from) : 0;
  const end = to ? minutes(to) : 1440;
  if (start >= end) throw new RangeError('Time range must increase within one day');
  return [start, end];
}

export function validateSchoolDayOverride(event: SchoolDayOverride): void {
  if (civilDate(event.date_from) > civilDate(event.date_to)) throw new RangeError('Date range must increase');
  timeRange(event.time_from, event.time_to);
  if ((event.time_from || event.time_to) && event.kind !== 'distance' && event.kind !== 'class_away') {
    throw new RangeError('Only distance and class_away support part of a day');
  }
  if (event.scope === 'school' && (event.targets.length || event.kind === 'class_away')) {
    throw new RangeError('School scope cannot have targets or class_away');
  }
  if (event.scope === 'classes' && !event.targets.length) throw new RangeError('Targets are required');
  for (const target of event.targets) {
    if (Object.values(target).filter(Boolean).length !== 1) throw new RangeError('Exactly one target is required');
    if (target.class_slot_id && event.kind !== 'distance') throw new RangeError('Slot targets are distance-only');
  }
}

function matches(event: SchoolDayOverride, context: SchoolDayContext, member?: SchoolDayMember): boolean {
  if (event.scope === 'school') return true;
  return event.targets.some(target => {
    if (target.class_slot_id) return target.class_slot_id === context.class_slot_id;
    // The roster is authoritative: a mixed group's class_id must not affect everyone.
    if (target.class_id) return member ? member.class_ids.includes(target.class_id) : target.class_id === context.class_id;
    if (target.group_id) return member ? member.group_ids.includes(target.group_id) : target.group_id === context.group_id;
    return false;
  });
}

function statusOf(events: readonly SchoolDayOverride[]): SchoolDayStatus {
  if (events.some(e => e.kind !== 'distance')) return 'off';
  return events.length ? 'distance' : 'normal';
}

function resolve(overrides: readonly SchoolDayOverride[], context: SchoolDayContext, from?: string, to?: string): SchoolDayState {
  const date = pragueDate(context.date);
  const [start, end] = timeRange(from, to);
  const candidates = overrides.filter(event => {
    validateSchoolDayOverride(event);
    if (event.school_id !== context.school_id || date < event.date_from || date > event.date_to) return false;
    const [eventStart, eventEnd] = timeRange(event.time_from, event.time_to);
    // Half-open local time intervals: adjacent lessons are not affected.
    return eventStart < end && eventEnd > start;
  });
  const members = context.members ?? [];
  const selected = candidates.filter(event => members.length
    ? members.some(member => matches(event, context, member)) : matches(event, context));
  const memberStates = members.map(member => ({
    student_id: member.student_id,
    status: statusOf(selected.filter(event => matches(event, context, member))),
  }));
  const states = memberStates.map(member => member.status);
  const status = !states.length ? statusOf(selected)
    : states.every(s => s === 'off') ? 'off'
    : states.filter(s => s !== 'off').every(s => s === 'distance') ? 'distance' : 'normal';
  return {
    date, status, overrides: selected,
    partial_day: selected.some(event => {
      const [a, b] = timeRange(event.time_from, event.time_to);
      return a > start || b < end;
    }),
    partial_attendance: states.some(s => s === 'off') && states.some(s => s !== 'off'),
    away_student_ids: members.filter(member => selected.some(event => event.kind === 'class_away' && matches(event, context, member)))
      .map(member => member.student_id),
    member_states: memberStates,
  };
}

/** Day summary: partial_day means status applies to only part of the day, not all lessons.
 * Slot-only overrides require getSchoolLessonState; without a slot they never hide a day.
 */
export function getSchoolDayState(overrides: readonly SchoolDayOverride[], context: Omit<SchoolDayContext, 'class_slot_id'>): SchoolDayState {
  return resolve(overrides, { ...context, class_slot_id: undefined });
}

/** Evaluate an actual occurrence, with Prague local start/end times. Any overlap is affected. */
export function getSchoolLessonState(overrides: readonly SchoolDayOverride[], context: SchoolDayContext & { time_from: string; time_to: string }): SchoolDayState {
  return resolve(overrides, context, context.time_from, context.time_to);
}