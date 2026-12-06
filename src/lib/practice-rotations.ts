import { getISOWeek, getISOWeekYear, startOfISOWeek, format, addDays, parseISO } from "date-fns";
import { dateRangeValid } from "./practice-permissions";
import { getSchoolDayState, type SchoolDayOverride } from "./school-days";
import { getCzPublicHolidays } from "./cz-public-holidays";
export interface RotationPreset { class_id:string; student_id:string|null; valid_from:string; valid_to:string; weekdays:number[]; week_parity:string; fixed_block:boolean; ended_at:string|null }
export interface RotationException {class_id:string;student_id:string|null;valid_from:string;valid_to:string;mode:string;ended_at:string|null;note:string}
export interface RotationDay {date:string;week:string;week_start:string;planned:boolean;reason:string}
export function conflictingRotationPresets<T extends RotationPreset>(presets: readonly T[], draft: RotationPreset): T[] {
 return presets.filter(p => p.class_id === draft.class_id && p.student_id === draft.student_id && !p.ended_at && p.valid_from <= draft.valid_to && p.valid_to >= draft.valid_from);
}
export const isoWeekKey = (date:string) => { const d=parseISO(date); return `${getISOWeekYear(d)}-W${String(getISOWeek(d)).padStart(2,"0")}`; };
export const isoWeekStart = (date:string) => format(startOfISOWeek(parseISO(date)),"yyyy-MM-dd");
export function validateRotation(p:RotationPreset) {
 if(!dateRangeValid(p.valid_from,p.valid_to)|| Date.parse(p.valid_to)-Date.parse(p.valid_from)>730*86400000) throw new Error("Rozsah smí být nejvýše 731 kalendářních dní.");
 if(!p.weekdays.length||new Set(p.weekdays).size!==p.weekdays.length||p.weekdays.some(d=>!Number.isInteger(d)||d<1||d>7)||!["all","even","odd"].includes(p.week_parity)) throw new Error("Vyberte platné dny a paritu týdnů.");
 if(p.fixed_block&&(p.weekdays.join(",")!=="1,2,3,4,5,6,7"||p.week_parity!=="all")) throw new Error("Pevný blok zahrnuje všechny dny bez parity.");
}
export function generateRotationDays(input:{from:string;to:string;schoolId:string;classId:string;studentId?:string;presets:readonly RotationPreset[];exceptions?:readonly RotationException[];schoolDays?:readonly SchoolDayOverride[];periods?:readonly {valid_from:string;valid_to:string|null}[];includePublicHolidays?:boolean}):RotationDay[] {
 if(!dateRangeValid(input.from,input.to)||Date.parse(input.to)-Date.parse(input.from)>730*86400000) throw new Error("Zvolte platný rozsah nejvýše 731 dní.");
 const holidays=new Map<string,string>();
 if(input.includePublicHolidays!==false) for(let y=Number(input.from.slice(0,4));y<=Number(input.to.slice(0,4));y++) for(const h of getCzPublicHolidays(y)) holidays.set(h.date,h.title);
 const result:RotationDay[]=[];
 for(let d=parseISO(input.from);format(d,"yyyy-MM-dd")<=input.to;d=addDays(d,1)) {
  const date=format(d,"yyyy-MM-dd");const weekday=d.getDay()||7;
  const matching=input.presets.filter(p=>p.class_id===input.classId&&!p.ended_at&&p.valid_from<=date&&p.valid_to>=date&&(p.student_id===null||p.student_id===input.studentId));
  const preset=matching.find(p=>p.student_id===input.studentId&&!!input.studentId)??matching.find(p=>p.student_id===null);
  const week=getISOWeek(d); let planned=!!preset&&(preset.fixed_block||preset.weekdays.includes(weekday))&&(preset.week_parity==="all"||(preset.week_parity==="even"?week%2===0:week%2===1));
  let reason=planned?"Praxe":"Bez praxe";
  const exceptions=(input.exceptions??[]).filter(e=>e.class_id===input.classId&&!e.ended_at&&e.valid_from<=date&&e.valid_to>=date&&(e.student_id===null||e.student_id===input.studentId));
  if(exceptions.some(e=>e.mode==="exclude")){planned=false;reason="Výjimka: bez praxe";}
  else if(exceptions.some(e=>e.mode==="include")){planned=true;reason="Výjimka: praxe";}
  if(input.periods&&!input.periods.some(p=>p.valid_from<=date&&(!p.valid_to||p.valid_to>=date))){planned=false;reason="Mimo období praxe";}
  const state=getSchoolDayState(input.schoolDays??[],{school_id:input.schoolId,class_id:input.classId,date,members:input.studentId?[{student_id:input.studentId,class_ids:[input.classId],group_ids:[]}]:undefined});
  if(holidays.has(date)){planned=false;reason=holidays.get(date)??"Státní svátek";}
  if(state.status==="off"){planned=false;reason=state.overrides.map(o=>o.title).join(", ");}
  result.push({date,week:isoWeekKey(date),week_start:isoWeekStart(date),planned,reason});
 }
 return result;
}
export function groupRotationWeeks(days:readonly RotationDay[]) { const weeks=new Map<string,RotationDay[]>();for(const day of days){const a=weeks.get(day.week)??[];a.push(day);weeks.set(day.week,a);}return [...weeks.entries()].map(([week,days])=>({week,days,planned:days.filter(d=>d.planned).length})); }
