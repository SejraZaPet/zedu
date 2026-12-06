// @vitest-environment node
import {expect,it} from 'vitest';
import {attendanceReportModel,workplaceStudentCounts} from './practice-reports';
const range={from:'2026-12-01',to:'2026-12-03'};
const cell={student_id:'a',first_name:'Jiří',last_name:'Černý',day:'2026-12-01',planned:true,status:'P',diary_confirmation:'confirmed'};
it('counts P/N/O once per student and class for the chosen inclusive range',()=>{
 const m=attendanceReportModel([cell,{...cell,day:'2026-12-02',status:'N'},{...cell,day:'2026-12-03',status:'O'},{...cell,day:'2026-12-04',status:'P'}],range);
 expect(m.days).toEqual(['2026-12-01','2026-12-02','2026-12-03']);expect(m.rows[0].counts).toEqual({P:1,N:1,O:1});expect(m.totals).toEqual({P:1,N:1,O:1});
});
it('never counts a non-practice day as present and preserves unrecorded days as dashes',()=>{
 const m=attendanceReportModel([{...cell,planned:false}],range);expect(m.rows[0].values).toEqual(['–','–','–']);expect(m.totals).toEqual({P:0,N:0,O:0});
});
it('sorts Czech surnames before first names',()=>{
 const m=attendanceReportModel([cell,{...cell,student_id:'b',first_name:'Žaneta',last_name:'Cibulka'},{...cell,student_id:'c',first_name:'Adam',last_name:'Dvořák'}],range);
 expect(m.rows.map(r=>r.name)).toEqual(['Cibulka Žaneta','Černý Jiří','Dvořák Adam']);
});
it('excludes rows outside the selected period',()=>{expect(attendanceReportModel([{...cell,day:'2026-11-30'}],range).rows).toEqual([]);});
it('counts only confirmed days and leaves pending diary hours out of the totals',()=>{const m=attendanceReportModel([cell,{...cell,day:'2026-12-02',status:null,diary_status:'P',diary_hours:8,diary_confirmation:'pending'}],range);expect(m.totals).toEqual({P:1,N:0,O:0});expect(m.rows[0].values).toEqual(['P','–','–']);});
const p={workplace_id:'site',student_id:'a',valid_from:'2026-12-01',valid_to:'2026-12-31',ended_at:null};
it('workplace totals count unique current students, not ended or future history',()=>{
 expect(workplaceStudentCounts([p,p,{...p,student_id:'b',ended_at:'2026-12-02'},{...p,student_id:'c',valid_from:'2027-01-01'}],'2026-12-06').get('site')).toBe(1);
});
it('workplace totals respect the selected authorized field',()=>{expect(workplaceStudentCounts([p,{...p,student_id:'b'}],'2026-12-06',new Set(['b'])).get('site')).toBe(1);});