export interface DiaryTime {id?:string;work_date:string;time_from:string;time_to:string;minor_declared?:boolean;absent?:boolean}
const minutes=(time:string)=>{if(!/^\d{2}:\d{2}(:\d{2})?$/.test(time))throw new Error("Zadej platný čas.");const [h,m,s=0]=time.split(":").map(Number);if(h>23||m>59||s>59)throw new Error("Zadej platný čas.");return h*60+m+s/60;};
export function diaryHours(from:string,to:string,absent=false) {const duration=minutes(to)-minutes(from);if(absent){if(duration!==0)throw new Error("Nepřítomnost musí mít shodný čas OD a DO.");return 0;}if(duration<=0)throw new Error("Čas DO musí být po čase OD ve stejném dni.");return Math.round(duration/60*100)/100;}
export function diaryOverlap(draft:DiaryTime,entries:readonly DiaryTime[]) {return entries.some(e=>e.id!==draft.id&&e.work_date===draft.work_date&&(draft.absent||e.absent||minutes(e.time_from)<minutes(draft.time_to)&&minutes(e.time_to)>minutes(draft.time_from)));}
export function diaryDayHours(draft:DiaryTime,entries:readonly DiaryTime[]) {return Math.round((entries.filter(e=>e.id!==draft.id&&e.work_date===draft.work_date).reduce((s,e)=>s+diaryHours(e.time_from,e.time_to,e.absent),0)+diaryHours(draft.time_from,draft.time_to,draft.absent))*100)/100;}
export const minorHoursWarning=(minor:boolean,hours:number)=>minor&&hours>8;
export const diaryEditable=(status:string)=>status==="draft";
export const DIARY_STATUS={draft:"Rozepsáno",submitted:"Odesláno – čeká na potvrzení",confirmed:"Potvrzeno"} as const;
