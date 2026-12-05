import {it,expect} from 'vitest';import {summarizePracticeDays,validateReportRange,practiceReportBatches,type PracticeReportDay} from './practice-reports';
const row:PracticeReportDay={student_id:'a',work_date:'2026-12-04',time_from:'07:00',time_to:'15:00',hours:8,status:'submitted'};
it('sums hours and counts distinct days per student',()=>expect(summarizePracticeDays([row,{...row,hours:2},{...row,student_id:'b',hours:4}])).toEqual([{student_id:'a',hours:10,days:1},{student_id:'b',hours:4,days:1}]));
it('limits export to 1000 rows in documents of 100',()=>{expect(practiceReportBatches(Array.from({length:201},()=>row)).map(b=>b.length)).toEqual([100,100,1]);expect(()=>practiceReportBatches(Array.from({length:1001},()=>row))).toThrow();});
it('limits range to 366 days',()=>{expect(()=>validateReportRange('2026-01-01','2027-01-02')).not.toThrow();expect(()=>validateReportRange('2026-01-01','2027-01-03')).toThrow();expect(()=>validateReportRange('2026-12-01','2026-01-01')).toThrow();});
