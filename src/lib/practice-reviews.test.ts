import {it,expect} from 'vitest';
import {averageNumericPracticeGrades,latestPracticeReview,practiceGradeLabel,validatePracticeReview,reviewOverdue,type PracticeReview} from './practice-reviews';
const first:PracticeReview={id:'a',week_id:'w',previous_id:null,grade:2,not_graded:false,evaluation:'Dobrá práce',correction_note:'',recorded_by:'manager',recorded_for:'workplace',created_at:'2026-12-05'};
it('requires a conscious grade 1–5 or N and allows empty text',()=>{for(const grade of [0,6,2.5])expect(()=>validatePracticeReview(grade,'','',false)).toThrow();expect(()=>validatePracticeReview(null,'','',false)).toThrow();expect(()=>validatePracticeReview(1,'','',false)).not.toThrow();expect(()=>validatePracticeReview(5,'Text','',false)).not.toThrow();expect(()=>validatePracticeReview(null,'','',false,true)).not.toThrow();expect(()=>validatePracticeReview(3,'','',false,true)).toThrow();});
it('requires a correction reason also for N',()=>{expect(()=>validatePracticeReview(2,'Text',' ',true)).toThrow();expect(()=>validatePracticeReview(2,'Text','Oprava překlepu',true)).not.toThrow();expect(()=>validatePracticeReview(null,'','Oprava na N',true,true)).not.toThrow();});
it('keeps history and chooses the linked revision independently of timestamps',()=>{const corrected={...first,id:'b',previous_id:'a',grade:1};expect(latestPracticeReview([corrected,first],'w')?.grade).toBe(1);expect(latestPracticeReview([first],'other')).toBeUndefined();});
it('labels N and ignores it in numeric averages',()=>{const n={grade:null,not_graded:true};expect(practiceGradeLabel(n)).toBe('N – nehodnoceno');expect(averageNumericPracticeGrades([{grade:1},{grade:3},n])).toBe(2);expect(averageNumericPracticeGrades([n])).toBeNull();});
it('warns strictly after seven days and never for reviewed weeks',()=>{const now=Date.parse('2026-12-12T12:00Z');expect(reviewOverdue('2026-12-05T12:00Z',false,now)).toBe(false);expect(reviewOverdue('2026-12-05T11:59Z',false,now)).toBe(true);expect(reviewOverdue('2026-12-01',true,now)).toBe(false);});
import {describe} from 'vitest';
import {weekReviewSource} from './practice-reviews';
describe('weekReviewSource',()=>{
 it('uses portal confirmation when the school has no record',()=>{expect(weekReviewSource(null,{grade:2})).toBe('portal');expect(weekReviewSource(null,{grade:null,not_graded:true})).toBe('portal');});
 it('reports none without any valid review',()=>{expect(weekReviewSource(null,null)).toBe('none');expect(weekReviewSource(null,{grade:null})).toBe('none');});
});
