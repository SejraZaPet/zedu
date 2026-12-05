import {dateRangeValid} from './practice-permissions';
export interface PracticeReportDay {student_id:string;work_date:string;time_from:string;time_to:string;hours:number;status:string}
export function validateReportRange(from:string,to:string) {if(!dateRangeValid(from,to)||Date.parse(to)-Date.parse(from)>366*86400000)throw new Error('Vyberte rozsah nejvýše 366 dnů.');}
export function summarizePracticeDays(rows:readonly PracticeReportDay[]) {
 const map=new Map<string,{student_id:string;hours:number;days:Set<string>;unconfirmedWeeks:Set<string>}>();
 for(const r of rows){if(!Number.isFinite(r.hours)||r.hours<0)throw new Error('Neplatný počet hodin v přehledu.');let item=map.get(r.student_id);if(!item){item={student_id:r.student_id,hours:0,days:new Set(),unconfirmedWeeks:new Set()};map.set(r.student_id,item);}item.hours+=r.hours;item.days.add(r.work_date);}
 return [...map.values()].map(r=>({student_id:r.student_id,hours:Math.round(r.hours*100)/100,days:r.days.size}));
}
const escape=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));
export function practiceReportHtml(title:string,rows:readonly PracticeReportDay[],names:Record<string,string>,range:{from:string;to:string}) {
 validateReportRange(range.from,range.to);if(rows.length>100)throw new Error('Jeden dokument může obsahovat nejvýše 100 zápisů.');
 return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>${escape(title)}</title><style>@page{size:A4;margin:12mm}body{font:12px Arial,sans-serif}h1{font-size:22px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid;padding:6px;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}thead{display:table-header-group}</style></head><body><h1>${escape(title)}</h1><p>${escape(range.from)} – ${escape(range.to)}</p><table><thead><tr><th>Žák</th><th>Den</th><th>OD–DO</th><th>Hodiny</th><th>Stav týdne</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escape(names[r.student_id]??'Žák')}</td><td>${escape(r.work_date)}</td><td>${escape(r.time_from.slice(0,5))}–${escape(r.time_to.slice(0,5))}</td><td>${r.hours.toLocaleString('cs-CZ')}</td><td>${escape(r.status==='reviewed'?'Hodnoceno':r.status==='submitted'?'Odesláno':r.status==='confirmed'?'Potvrzeno':'Rozepsáno')}</td></tr>`).join('')}</tbody></table><p>Celkem ${rows.reduce((sum,r)=>sum+r.hours,0).toLocaleString('cs-CZ')} hodin · Bezli</p></body></html>`;
}
export function practiceReportBatches(rows:readonly PracticeReportDay[]) {if(rows.length>1000)throw new Error('Export může mít nejvýše 1 000 zápisů. Zužte období nebo výběr.');const out:PracticeReportDay[][]=[];for(let i=0;i<rows.length;i+=100)out.push(rows.slice(i,i+100));return out;}
