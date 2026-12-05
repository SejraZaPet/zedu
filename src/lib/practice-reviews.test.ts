import {it,expect} from 'vitest';
import {latestPracticeReview,validatePracticeReview,reviewOverdue,type PracticeReview} from './practice-reviews';
const first:PracticeReview={id:'a',week_id:'w',previous_id:null,grade:2,evaluation:'Dobrá práce',correction_note:'',recorded_by:'manager',recorded_for:'workplace',created_at:'2026-12-05'};
it('requires grade 1–5 and text',()=>{for(const grade of [0,6,2.5])expect(()=>validatePracticeReview(grade,'Text','',false)).toThrow();expect(()=>validatePracticeReview(1,'','',false)).toThrow();expect(()=>validatePracticeReview(5,'Text','',false)).not.toThrow();});
it('requires a correction reason',()=>{expect(()=>validatePracticeReview(2,'Text',' ',true)).toThrow();expect(()=>validatePracticeReview(2,'Text','Oprava překlepu',true)).not.toThrow();});
it('keeps history and chooses the linked revision independently of timestamps',()=>{const corrected={...first,id:'b',previous_id:'a',grade:1};expect(latestPracticeReview([corrected,first],'w')?.grade).toBe(1);expect(latestPracticeReview([first],'other')).toBeUndefined();});
it('warns strictly after seven days and never for reviewed weeks',()=>{const now=Date.parse('2026-12-12T12:00Z');expect(reviewOverdue('2026-12-05T12:00Z',false,now)).toBe(false);expect(reviewOverdue('2026-12-05T11:59Z',false,now)).toBe(true);expect(reviewOverdue('2026-12-01',true,now)).toBe(false);});
