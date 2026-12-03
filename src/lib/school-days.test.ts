import { describe, expect, it } from 'vitest';
import { getSchoolDayState, getSchoolLessonState, pragueDate, validateSchoolDayOverride, type SchoolDayOverride, type SchoolDayMember } from './school-days';

const event = (patch: Partial<SchoolDayOverride> = {}): SchoolDayOverride => ({
  id: 'off', school_id: 'school-a', kind: 'holiday', title: 'Volno', source: 'manual',
  date_from: '2026-12-03', date_to: '2026-12-05', scope: 'school', targets: [], ...patch,
});
const context = { school_id: 'school-a', date: '2026-12-03', class_id: '7a' };
const lesson = { ...context, time_from: '09:00', time_to: '09:45' };
const members: SchoolDayMember[] = [
  { student_id: 'anna', class_ids: ['7a'], group_ids: ['mixed'] },
  { student_id: 'boris', class_ids: ['7b'], group_ids: ['mixed'] },
];
const away = event({ kind: 'class_away', scope: 'classes', targets: [{ class_id: '7a' }] });

describe('Prague civil dates', () => {
  it('keeps date-only values', () => expect(pragueDate('2026-12-03')).toBe('2026-12-03'));
  it('converts winter midnight from UTC', () => expect(pragueDate('2026-12-02T23:15:00Z')).toBe('2026-12-03'));
  it('uses summer DST', () => expect(pragueDate(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02'));
  it.each(['2026-03-28T23:30:00Z', '2026-03-29T01:30:00Z'])('handles DST transition %s', instant => {
    expect(pragueDate(instant)).toBe('2026-03-29');
  });
  it.each(['2026-02-30', 'invalid', '2026-12-03T09:00:00'])('rejects invalid or ambiguous input %s', date => {
    expect(() => pragueDate(date)).toThrow(RangeError);
  });
});

describe('school day ranges and priorities', () => {
  it.each([
    ['2026-12-02', 'normal'], ['2026-12-03', 'off'], ['2026-12-05', 'off'], ['2026-12-06', 'normal'],
  ])('includes both date boundaries: %s', (date, status) => {
    expect(getSchoolDayState([event()], { ...context, date }).status).toBe(status);
  });
  it('handles a single day', () => {
    const single = event({ date_to: '2026-12-03' });
    expect(getSchoolDayState([single], context).status).toBe('off');
    expect(getSchoolDayState([single], { ...context, date: '2026-12-04' }).status).toBe('normal');
  });
  it.each(['holiday', 'director_day', 'public_holiday', 'other_off'] as const)('%s overrides distance in either order', kind => {
    const off = event({ kind });
    const distance = event({ id: 'remote', kind: 'distance' });
    expect(getSchoolDayState([distance, off], context).status).toBe('off');
    expect(getSchoolDayState([off, distance], context).status).toBe('off');
  });
  it('distance overrides normal', () => expect(getSchoolDayState([event({ kind: 'distance' })], context).status).toBe('distance'));
  it('a class-targeted event does not affect another class or unassigned personal lesson', () => {
    expect(getSchoolDayState([away], { ...context, class_id: '7b' }).status).toBe('normal');
    expect(getSchoolDayState([away], { school_id: 'school-a', date: context.date }).status).toBe('normal');
  });
  it('school-wide off affects a personal lesson in that school', () => {
    expect(getSchoolDayState([event()], { school_id: 'school-a', date: context.date }).status).toBe('off');
  });
  it('teacher in multiple schools: only school-a lessons are affected', () => {
    expect(getSchoolLessonState([event()], lesson).status).toBe('off');
    expect(getSchoolLessonState([event()], { ...lesson, school_id: 'school-b' }).status).toBe('normal');
  });
  it('school isolation also applies with matching slot and membership IDs', () => {
    const remote = event({ kind: 'distance', scope: 'classes', targets: [{ class_slot_id: 'slot' }] });
    expect(getSchoolLessonState([remote, away], { ...lesson, school_id: 'school-b', class_slot_id: 'slot', members }).status).toBe('normal');
  });
});

describe('class away and mixed membership', () => {
  it('affects overlapping lessons only, with half-open time boundaries', () => {
    const part = { ...away, time_from: '09:00', time_to: '11:00' };
    expect(getSchoolLessonState([part], lesson).status).toBe('off');
    expect(getSchoolLessonState([part], { ...lesson, time_from: '08:15', time_to: '09:00' }).status).toBe('normal');
    expect(getSchoolLessonState([part], { ...lesson, time_from: '11:00', time_to: '11:45' }).status).toBe('normal');
    expect(getSchoolLessonState([part], { ...lesson, time_from: '08:45', time_to: '09:30' }).partial_day).toBe(true);
    expect(getSchoolDayState([part], context).partial_day).toBe(true);
  });
  it('in a mixed group only the away class members lose the lesson', () => {
    const state = getSchoolLessonState([away], { ...lesson, group_id: 'mixed', members });
    expect(state.status).toBe('normal');
    expect(state.partial_attendance).toBe(true);
    expect(state.away_student_ids).toEqual(['anna']);
    expect(state.member_states).toEqual([{ student_id: 'anna', status: 'off' }, { student_id: 'boris', status: 'normal' }]);
  });
  it('the student view evaluates only that student, not the entire mixed group', () => {
    expect(getSchoolLessonState([away], { ...lesson, group_id: 'mixed', members: members.slice(0, 1) }).status).toBe('off');
    expect(getSchoolLessonState([away], { ...lesson, group_id: 'mixed', members: members.slice(1) }).status).toBe('normal');
  });
  it('whole group away cancels all its members, just like a class', () => {
    const groupAway = { ...away, targets: [{ group_id: 'mixed' }] };
    const state = getSchoolLessonState([groupAway], { ...lesson, group_id: 'mixed', members });
    expect(state.status).toBe('off');
    expect(state.partial_attendance).toBe(false);
    expect(state.away_student_ids).toEqual(['anna', 'boris']);
  });
  it('all classes away also means the entire mixed lesson is off', () => {
    const state = getSchoolLessonState([away, { ...away, id: 'b', targets: [{ class_id: '7b' }] }], { ...lesson, members });
    expect(state.status).toBe('off');
  });
  it('remaining group members may still be distance learners', () => {
    const state = getSchoolLessonState([away, event({ kind: 'distance' })], { ...lesson, members });
    expect(state.status).toBe('distance');
    expect(state.partial_attendance).toBe(true);
  });
  it('does not mutate input events or memberships', () => {
    const snapshot = JSON.stringify({ away, members });
    getSchoolLessonState([away], { ...lesson, members });
    expect(JSON.stringify({ away, members })).toBe(snapshot);
  });
});

describe('distance for individual lessons', () => {
  const remote = event({ kind: 'distance', scope: 'classes', targets: [{ class_slot_id: 'slot-1' }], time_from: '09:00:00', time_to: '10:00:00' });
  it('matches the exact slot, school, date and time', () => {
    expect(getSchoolLessonState([remote], { ...lesson, class_slot_id: 'slot-1' }).status).toBe('distance');
    expect(getSchoolLessonState([remote], { ...lesson, class_slot_id: 'slot-2' }).status).toBe('normal');
    expect(getSchoolLessonState([remote], { ...lesson, class_slot_id: 'slot-1', date: '2026-12-06' }).status).toBe('normal');
    expect(getSchoolLessonState([remote], { ...lesson, class_slot_id: 'slot-1', time_from: '10:00', time_to: '10:45' }).status).toBe('normal');
  });
  it('does not make the entire day distance-only', () => expect(getSchoolDayState([remote], context).status).toBe('normal'));
  it('school off has priority even over slot distance', () => {
    expect(getSchoolLessonState([remote, event()], { ...lesson, class_slot_id: 'slot-1' }).status).toBe('off');
  });
});

describe('invalid rules fail explicitly', () => {
  it.each([
    { date_to: '2026-12-02' }, { time_from: '09:00' },
    { kind: 'distance', time_from: '11:00', time_to: '10:00' },
    { kind: 'distance', time_from: '25:00', time_to: '26:00' },
    { kind: 'holiday', time_from: '09:00', time_to: '10:00' },
    { kind: 'class_away' }, { scope: 'classes', targets: [] },
    { scope: 'classes', targets: [{ class_slot_id: 'slot-1' }] },
  ] satisfies Partial<SchoolDayOverride>[])('rejects invalid event %j', patch => {
    expect(() => validateSchoolDayOverride(event(patch))).toThrow(RangeError);
  });
});