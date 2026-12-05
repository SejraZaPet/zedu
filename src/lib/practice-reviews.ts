export interface PracticeReview { id:string; week_id:string; previous_id:string|null; grade:number; evaluation:string; correction_note:string; recorded_by:string; recorded_for:string; created_at:string }
export function latestPracticeReview(rows:readonly PracticeReview[],weekId:string) {
 const relevant=rows.filter(r=>r.week_id===weekId);const replaced=new Set(relevant.map(r=>r.previous_id));return relevant.find(r=>!replaced.has(r.id));
}
export function validatePracticeReview(grade:number,evaluation:string,note:string,correction:boolean) {
 if(!Number.isInteger(grade)||grade<1||grade>5)throw new Error('Vyberte známku od 1 do 5.');
 if(!evaluation.trim()||evaluation.trim().length>10000)throw new Error('Slovní hodnocení je povinné a může mít nejvýše 10 000 znaků.');
 if(note.length>2000||(correction&&!note.trim()))throw new Error('Oprava závazné známky vyžaduje poznámku, nejvýše 2 000 znaků.');
}
export function reviewOverdue(submittedAt:string|null,reviewed:boolean,now=Date.now()) {return !reviewed&&submittedAt!==null&&Number.isFinite(Date.parse(submittedAt))&&now-Date.parse(submittedAt)>7*86400000;}
