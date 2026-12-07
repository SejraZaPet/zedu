import { supabase } from '@/integrations/supabase/client';
import type { StudentNameLike } from './student-name';
export const PORTAL_SESSION_KEY='bezli:practice-workplace-session:v1';
export const PORTAL_IDLE_MS=30*60000;
export const PORTAL_FAILURE='Přístup se nepodařilo ověřit. Zkontrolujte přístupový list nebo kontaktujte školu. Po opakovaných pokusech vyčkejte 10 minut.';
export type PortalStudent=StudentNameLike & {id:string;name:string;class_name:string;valid_from:string;valid_to:string;rezim_rotace?:'liche'|'sude'|'kazdy'|null;pocet_cekajicich_tydnu?:number;pocet_vracenych_tydnu?:number};
export type PortalConfirmation={grade:number|null;not_graded:boolean;evaluation:string;responsible_name:string;confirmed_hours:number;created_at:string};
export type InvalidPortalConfirmation=PortalConfirmation&{invalidated_at:string};
export type PortalWeek={id:string;week_start:string;status:string;entries:{id:string;work_date:string;time_from:string;time_to:string;hours:number;description:string;absent:boolean;workplace_edits?:import('./practice-employer-edits').EmployerEdit[]}[];confirmation:PortalConfirmation|null;invalid_confirmation?:InvalidPortalConfirmation|null;return_reason?:string|null;return_source?:'school'|'workplace'|null;return_resubmitted_at?:string|null};
export type PortalResult={ok:boolean;session?:string;workplace_name?:string;students?:PortalStudent[];weeks?:PortalWeek[];confirmation?:PortalConfirmation;state?:string;token?:string;pin?:string;expires_at?:string;returned?:boolean;otpRequired?:boolean;emailKnown?:boolean;emailMasked?:string;responsible_name?:string;require_email?:boolean;email_verified?:boolean;email_masked?:string|null};
export class PortalAccessError extends Error { constructor(message:string, public expired:boolean){super(message);} }
export function invitationToken(hash:string) {return /^#[a-f0-9]{64}$/.test(hash)?hash.slice(1):null;}
export function accessLink(origin:string,token:string) {if(!/^[a-f0-9]{64}$/.test(token))throw new Error('Neplatný odkaz.');return `${new URL(origin).origin}/praxe/pozvanka#${token}`;}
export function readPortalSession(storage:Pick<Storage,'getItem'|'removeItem'>,now=Date.now()) {
 try{const raw=storage.getItem(PORTAL_SESSION_KEY);if(!raw)return null;const v=JSON.parse(raw);if(typeof v.token!=='string'||v.token.length>300||typeof v.lastActivity!=='number'||v.lastActivity>now||now-v.lastActivity>=PORTAL_IDLE_MS){storage.removeItem(PORTAL_SESSION_KEY);return null;}return v.token as string;}catch{try{storage.removeItem(PORTAL_SESSION_KEY);}catch{/* Storage blocked. */}return null;}
}
export function savePortalSession(token:string|null) {try{if(token)sessionStorage.setItem(PORTAL_SESSION_KEY,JSON.stringify({token,lastActivity:Date.now()}));else sessionStorage.removeItem(PORTAL_SESSION_KEY);}catch{/* Memory-only access still works. */}}
export async function portalRequest(body:Record<string,unknown>):Promise<PortalResult> {
 const {data,error}=await supabase.functions.invoke('practice-workplace-portal',{body});
 if(error){const status=error.context instanceof Response?error.context.status:0;throw new PortalAccessError(status===404||status===503||status===0?'Přístup pracovišť zatím není aktivován. Kontaktujte školu.':PORTAL_FAILURE,status===401);}
 if(!data||data.ok!==true)throw new Error(PORTAL_FAILURE);
 return data as PortalResult;
}
export function totalWeekHours(week:PortalWeek) {return Math.round(week.entries.filter(e=>!e.absent).reduce((n,e)=>n+Number(e.hours),0)*100)/100;}
