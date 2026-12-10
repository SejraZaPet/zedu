export interface PracticeReview { id:string; week_id:string; previous_id:string|null; grade:number|null; not_graded?:boolean; evaluation:string; correction_note:string; recorded_by:string; recorded_for:string; created_at:string }
export function latestPracticeReview(rows:readonly PracticeReview[],weekId:string) {
 const relevant=rows.filter(r=>r.week_id===weekId);const replaced=new Set(relevant.map(r=>r.previous_id));return relevant.find(r=>!replaced.has(r.id));
}
export function practiceGradeLabel(review:{grade:number|null;not_graded?:boolean}) {
 return review.not_graded?'N – nehodnoceno':review.grade===null?'Známka není dostupná':String(review.grade);
}
export function validatePracticeReview(grade:number|null,evaluation:string,note:string,correction:boolean,notGraded=false) {
 if(notGraded&&grade!==null)throw new Error('Při volbě N – nehodnoceno nesmí být vybraná číselná známka.');
 if(!notGraded&&(!Number.isInteger(grade)||(grade??0)<1||(grade??0)>5))throw new Error('Vyberte známku od 1 do 5 nebo N – nehodnoceno.');
 if(evaluation.trim().length>10000)throw new Error('Slovní hodnocení může mít nejvýše 10 000 znaků.');
 if(note.length>2000||(correction&&!note.trim()))throw new Error('Oprava závazné známky vyžaduje poznámku, nejvýše 2 000 znaků.');
}
export function averageNumericPracticeGrades(rows:readonly {grade:number|null;not_graded?:boolean}[]) {
 const grades=rows.filter(row=>!row.not_graded&&typeof row.grade==='number'&&Number.isInteger(row.grade)&&row.grade>=1&&row.grade<=5).map(row=>row.grade as number);
 return grades.length?Math.round(grades.reduce((sum,grade)=>sum+grade,0)/grades.length*100)/100:null;
}
export function reviewOverdue(submittedAt:string|null,reviewed:boolean,now=Date.now()) {return !reviewed&&submittedAt!==null&&Number.isFinite(Date.parse(submittedAt))&&now-Date.parse(submittedAt)>7*86400000;}
export interface PortalWeekReview { grade:number|null; not_graded?:boolean|null; evaluation?:string|null; responsible_name?:string|null; confirmed_at?:string|null }
/** Which valid review to show for a week: the school's own record, else a valid portal confirmation, else none. */
export function weekReviewSource(schoolReview:PracticeReview|null,portal:PortalWeekReview|null|undefined):'school'|'portal'|'none' {
 if(schoolReview)return 'school';
 if(portal&&(portal.not_graded||portal.grade!=null))return 'portal';
 return 'none';
}
