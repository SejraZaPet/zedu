import {latestPracticeReview,type PracticeReview} from './practice-reviews';
import {isoWeekStart} from './practice-rotations';
import {dateRangeValid} from './practice-permissions';
import {compareStudents,formatStudentName,type StudentNameLike} from './student-name';
import {attendanceCellState} from './practice-attendance';
export interface PracticeReportDay {student_id:string;work_date:string;time_from:string;time_to:string;hours:number;status:string;absent?:boolean;confirmation_state?:string;description?:string;grade?:number|null;not_graded?:boolean;evaluation?:string;employer_edit?:string}
export function enrichPracticeReportDays(rows:readonly PracticeReportDay[],entries:readonly {student_id:string;work_date:string;time_from:string;description:string;week_id:string;employer_edit?:string}[],weeks:readonly {id:string;student_id:string;week_start:string}[],reviews:readonly PracticeReview[],authorized:boolean):PracticeReportDay[] {
 if(!authorized)return rows.map(({student_id,work_date,time_from,time_to,hours,status,absent,confirmation_state})=>({student_id,work_date,time_from,time_to,hours,status,absent,confirmation_state}));
 return rows.map(row=>{const entry=entries.find(e=>e.student_id===row.student_id&&e.work_date===row.work_date&&e.time_from===row.time_from);const week=weeks.find(w=>w.student_id===row.student_id&&w.week_start===isoWeekStart(row.work_date));const review=week?latestPracticeReview(reviews,week.id):undefined;return {...row,description:entry?.description,employer_edit:entry?.employer_edit,grade:review?.grade,not_graded:review?.not_graded,evaluation:review?.evaluation,status:review?(review.not_graded?'not_graded':'reviewed'):row.status};});
}
export function validateReportRange(from:string,to:string) {if(!dateRangeValid(from,to)||Date.parse(to)-Date.parse(from)>366*86400000)throw new Error('Vyberte rozsah nejvýše 366 dnů.');}
export function summarizePracticeDays(rows:readonly PracticeReportDay[]) {
 const map=new Map<string,{student_id:string;hours:number;days:Set<string>;absences:Set<string>}>();
 for(const r of rows.filter(row=>row.confirmation_state==='confirmed')){if(!Number.isFinite(r.hours)||r.hours<0)throw new Error('Neplatný počet hodin v přehledu.');let item=map.get(r.student_id);if(!item){item={student_id:r.student_id,hours:0,days:new Set(),absences:new Set()};map.set(r.student_id,item);}if(r.absent)item.absences.add(r.work_date);else{item.hours+=r.hours;item.days.add(r.work_date);}}
 return [...map.values()].map(r=>({student_id:r.student_id,hours:Math.round(r.hours*100)/100,days:r.days.size,absences:r.absences.size}));
}
const escape=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));
export function practiceReportHtml(title:string,rows:readonly PracticeReportDay[],names:Record<string,string>,range:{from:string;to:string}) {
 validateReportRange(range.from,range.to);if(rows.length>100)throw new Error('Jeden dokument může obsahovat nejvýše 100 zápisů.');
 const confirmedRows=rows.filter(r=>r.confirmation_state==='confirmed');
 const workedDays=new Set(confirmedRows.filter(r=>!r.absent).map(r=>`${r.student_id}:${r.work_date}`)).size;
 const absentDays=new Set(confirmedRows.filter(r=>r.absent).map(r=>`${r.student_id}:${r.work_date}`)).size;
 return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${escape(title)}</title><style>@page{size:A4;margin:12mm}body{font:12px Arial,sans-serif}h1{font-size:22px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid;padding:6px;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}thead{display:table-header-group}</style></head><body><h1>${escape(title)}</h1><p>${escape(range.from)} – ${escape(range.to)}</p><table><thead><tr><th>Žák</th><th>Den</th><th>OD–DO</th><th>Hodiny</th><th>Stav dne</th><th>Stav týdne</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escape(names[r.student_id]??'Žák')}</td><td>${escape(r.work_date)}</td><td>${r.absent?'—':`${escape(r.time_from.slice(0,5))}–${escape(r.time_to.slice(0,5))}`}</td><td>${r.absent?0:r.hours.toLocaleString('cs-CZ')}</td><td>${r.absent?'Nepřítomen':'Práce'}${r.employer_edit?' · upraveno pracovištěm':''}</td><td>${escape(r.not_graded?'N – nehodnoceno':r.status==='reviewed'?'Hodnoceno':r.status==='submitted'?'Odesláno':r.status==='confirmed'?'Potvrzeno':'Rozepsáno')}</td></tr>`).join('')}</tbody></table>${rows.filter(r=>r.description||r.evaluation||r.employer_edit).map(r=>`<section><h2>${escape(names[r.student_id]??'Žák')} · ${escape(r.work_date)}</h2>${r.employer_edit?`<p><em>${escape(r.employer_edit)}</em></p>`:''}${r.description?`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(r.description)}</p>`:''}${r.not_graded?`<p><strong>N – nehodnoceno</strong></p>`:typeof r.grade==='number'?`<p><strong>Závazná známka pracoviště: ${r.grade}</strong></p>`:''}${r.evaluation?`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(r.evaluation)}</p>`:''}</section>`).join('')}<p>Celkem ${confirmedRows.filter(r=>!r.absent).reduce((sum,r)=>sum+r.hours,0).toLocaleString('cs-CZ')} hodin · ${workedDays} odpracovaných dnů · ${absentDays} nepřítomných dnů · Bezli</p></body></html>`;
}
export function practiceReportBatches(rows:readonly PracticeReportDay[]) {if(rows.length>1000)throw new Error('Export může mít nejvýše 1 000 zápisů. Zužte období nebo výběr.');const out:PracticeReportDay[][]=[];let chunk:PracticeReportDay[]=[];let chars=0;for(const row of rows){const size=(row.description?.length??0)+(row.evaluation?.length??0);if(chunk.length&&(chunk.length>=100||chars+size>100000)){out.push(chunk);chunk=[];chars=0;}chunk.push(row);chars+=size;}if(chunk.length)out.push(chunk);return out;}

// Data-only report models: future anonymous summaries can reuse counts without names.
export type AttendanceReportCell = StudentNameLike & {student_id:string;day:string;planned:boolean;status:string|null;diary_status?:string|null;diary_from?:string|null;diary_to?:string|null;diary_hours?:number|null;diary_absent?:boolean|null;diary_confirmation?:string|null};
export function attendanceReportModel(cells:readonly AttendanceReportCell[],range:{from:string;to:string}) {
 validateReportRange(range.from,range.to);
 const days:string[]=[];for(let d=Date.parse(range.from);d<=Date.parse(range.to);d+=86400000)days.push(new Date(d).toISOString().slice(0,10));
 const filtered=cells.filter(c=>c.day>=range.from&&c.day<=range.to);
 const students=[...new Map(filtered.map(c=>[c.student_id,c])).values()].sort(compareStudents);
 const byCell=new Map(filtered.map(c=>[`${c.student_id}:${c.day}`,c]));
 const rows=students.map(s=>{const counts={P:0,N:0,O:0};const values=days.map(day=>{const c=byCell.get(`${s.student_id}:${day}`);const state=c?attendanceCellState(c):null;const v=state?.confirmation==='confirmed'&&state.status?state.status:'–';if(v!=='–')counts[v]++;return v;});return {student_id:s.student_id,name:formatStudentName(s),values,counts};});
 const totals=rows.reduce((a,r)=>({P:a.P+r.counts.P,N:a.N+r.counts.N,O:a.O+r.counts.O}),{P:0,N:0,O:0});
 return {days,rows,totals};
}
export type PracticePrintHeader={school:string;className?:string;teacher?:string;generated:string};
const csDate=(s:string)=>new Date(`${s.slice(0,10)}T12:00Z`).toLocaleDateString('cs-CZ');
function printDocument(title:string,pages:readonly string[]) {
 return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${escape(title)}</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}html,body{margin:0;padding:0;font:10px Arial,sans-serif;color:#111;background:#fff}.sheet{width:277mm;min-height:180mm;position:relative;padding-bottom:12mm;break-after:page}.sheet:last-child{break-after:auto}h1{font-size:18px;margin:0 0 3mm}p{margin:2mm 0}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #777;padding:2mm 1mm;overflow-wrap:anywhere;vertical-align:top;text-align:center}th:first-child,td:first-child{text-align:left;width:55mm}thead{display:table-header-group}tr{break-inside:avoid}footer{position:static;margin-top:8mm;width:100%;text-align:right;font-size:9px}.meta{margin-bottom:4mm}.contact{white-space:pre-line}tfoot{font-weight:bold}</style></head><body>${pages.map((p,i)=>`<section class="sheet">${p}<footer>Bezli · Strana ${i+1} z ${pages.length}</footer></section>`).join('')}</body></html>`;
}
export function attendancePrintHtml(cells:readonly AttendanceReportCell[],range:{from:string;to:string},header:PracticePrintHeader) {
 const model=attendanceReportModel(cells,range);const pages:string[]=[];
 for(let d=0;d<model.days.length;d+=14)for(let r=0;r<Math.max(1,model.rows.length);r+=12){const days=model.days.slice(d,d+14);const rows=model.rows.slice(r,r+12);
 pages.push(`<h1>Docházka praxe · ${escape(header.className??'Třída')}</h1><div class="meta"><p>Škola: ${escape(header.school)} · Třídní: ${escape(header.teacher??'Údaj není dostupný')}</p><p>Období: ${csDate(range.from)} – ${csDate(range.to)} · Vygenerováno: ${escape(header.generated)}</p><p>P = přítomen · N – nepřítomen · O = omluven · – = bez praxe nebo nezapsáno</p></div><table><thead><tr><th>Žák</th>${days.map(day=>`<th>${new Date(`${day}T12:00Z`).toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric'})}</th>`).join('')}<th>Σ P</th><th>Σ N</th><th>Σ O</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${escape(row.name)}</td>${row.values.slice(d,d+14).map(v=>`<td>${v==='N'?'N – nepřítomen':v}</td>`).join('')}<td>${row.counts.P}</td><td>${row.counts.N}</td><td>${row.counts.O}</td></tr>`).join('')}</tbody></table><p>Součty za celé zvolené období (neopakují sečtení jednotlivých stran): třída P ${model.totals.P} · N ${model.totals.N} · O ${model.totals.O}.</p><p>Na této straně dny ${csDate(days[0])} – ${csDate(days[days.length-1])}, žáci ${model.rows.length?r+1:0}–${Math.min(r+12,model.rows.length)} z ${model.rows.length}. Součty u žáků jsou za celé období.</p>`);
 }
 return printDocument('Docházka praxe',pages);
}
export type WorkplacePrintRow={name:string;contacts:string[];cooperating:boolean;students:number};
export function workplaceStudentCounts(placements:readonly {workplace_id:string;student_id:string;valid_from:string;valid_to:string;ended_at:string|null}[],day:string,allowedStudents?:ReadonlySet<string>) {
 const ids=new Map<string,Set<string>>();for(const p of placements)if(!p.ended_at&&p.valid_from<=day&&p.valid_to>=day&&(!allowedStudents||allowedStudents.has(p.student_id))){const set=ids.get(p.workplace_id)??new Set<string>();set.add(p.student_id);ids.set(p.workplace_id,set);}return new Map([...ids].map(([id,set])=>[id,set.size]));
}
export function workplacesPrintHtml(rows:readonly WorkplacePrintRow[],field:string,header:PracticePrintHeader) {
 const sorted=[...rows].sort((a,b)=>a.name.localeCompare(b.name,'cs'));const pages:string[]=[];
 for(let i=0;i<Math.max(1,sorted.length);i+=6)pages.push(`<h1>Pracoviště · ${escape(field)}</h1><div class="meta"><p>Škola: ${escape(header.school)} · Vygenerováno: ${escape(header.generated)}</p><p>Počet žáků: aktuální platná přiřazení v oboru · ${rows.length} pracovišť</p></div><table><thead><tr><th>Pracoviště</th><th>Kontakty</th><th>Spolupráce</th><th>Počet žáků</th></tr></thead><tbody>${sorted.slice(i,i+6).map(row=>`<tr><td>${escape(row.name)}</td><td class="contact">${row.contacts.map(escape).join('\n')||'–'}</td><td>${row.cooperating?'Spolupracujeme':'Nespolupracujeme'}</td><td>${row.students}</td></tr>`).join('')}</tbody></table>`);
 return printDocument('Pracoviště',pages);
}
