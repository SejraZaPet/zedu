import { z } from 'npm:zod@4';
export const IDLE_MS = 30 * 60000;
export const LOCK_MS = 10 * 60000;
export const INVITATION_MS = 14 * 86400000;
export const MAX_ATTEMPTS = 5;
const uuid = z.string().uuid();
const login = z.object({ action:z.literal('login'), token:z.string().regex(/^[a-f0-9]{64}$/), pin:z.string().regex(/^\d{8}$/), termsAccepted:z.literal(true), privacyAcknowledged:z.literal(true) }).strict();
const session = z.string().min(100).max(300);
const tokenField = z.string().regex(/^[a-f0-9]{64}$/), pinField = z.string().regex(/^\d{8}$/);
export const OTP_MS = 10 * 60000;
export function randomCode() { const limit=Math.floor(2**32/1000000)*1000000; let n=limit; while(n>=limit)n=crypto.getRandomValues(new Uint32Array(1))[0]; return String(n%1000000).padStart(6,'0'); }
export const RequestSchema = z.discriminatedUnion('action', [
 login,
 z.object({action:z.literal('otp_send'),token:tokenField,pin:pinField,email:z.string().trim().toLowerCase().email().max(254).optional(),responsibleName:z.string().trim().min(2).max(120).optional(),termsAccepted:z.literal(true),privacyAcknowledged:z.literal(true)}).strict(),
 z.object({action:z.literal('otp_verify'),token:tokenField,pin:pinField,code:z.string().regex(/^\d{6}$/)}).strict(),
 z.object({action:z.literal('open'),token:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 z.object({action:z.literal('students'),session}).strict(),
 z.object({action:z.literal('weeks'),session,studentId:uuid}).strict(),
 z.object({action:z.literal('logout'),session}).strict(),
 z.object({action:z.literal('confirm'),session,weekId:uuid,grade:z.number().int().min(1).max(5).nullable(),notGraded:z.boolean(),evaluation:z.string().trim().max(10000),responsibleName:z.string().trim().min(2).max(120),confirmedHours:z.number().positive().max(168),hoursAccepted:z.literal(true)}).strict().superRefine((value,ctx)=>{if(value.notGraded?value.grade!==null:value.grade===null)ctx.addIssue({code:'custom',message:'Vyberte právě známku 1–5 nebo N.'});}),
 z.object({action:z.literal('edit_day'),session,weekId:uuid,entryId:uuid,timeFrom:z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),timeTo:z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),absent:z.boolean(),responsibleName:z.string().trim().min(2).max(120),note:z.string().trim().max(1000)}).strict().superRefine((v,ctx)=>{if(!v.absent&&(!v.timeFrom||!v.timeTo||v.timeTo<=v.timeFrom))ctx.addIssue({code:'custom',message:'Zadejte platný čas od–do.'});}),
 z.object({action:z.literal('return'),session,weekId:uuid,reason:z.string().trim().min(1).max(2000),responsibleName:z.string().trim().min(2).max(120)}).strict(),
 ...(['generate','revoke','status','require_email_on','require_email_off','reset_email'] as const).map(action=>z.object({action:z.literal(action),workplaceId:uuid}).strict()),
]);
export type PortalRequest = z.infer<typeof RequestSchema>;
const encoder = new TextEncoder();
export const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
export function randomPin() { const limit=Math.floor(2**32/100000000)*100000000; let n=limit; while(n>=limit)n=crypto.getRandomValues(new Uint32Array(1))[0]; return String(n%100000000).padStart(8,'0'); }
export async function digest(pepper:string,scope:string,value:string) {
 if(pepper.length<32)throw new Error('Secret configuration unavailable');
 const key=await crypto.subtle.importKey('raw',encoder.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(`${scope}\0${value}`))),b=>b.toString(16).padStart(2,'0')).join('');
}
export function equal(a:string,b:string) { if(a.length!==64||b.length!==64)return false; let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0; }
export async function signSession(pepper:string,id:string,nonce:string,now:number) {
 const payload=`${id}.${nonce}.${Math.floor((now+IDLE_MS)/1000)}`;
 return `${payload}.${await digest(pepper,'session-signature',payload)}`;
}
export async function verifySession(pepper:string,token:string,now:number) {
 const parts=token.split('.'); if(parts.length!==4)return null;
 const [id,nonce,expires,signature]=parts;
 if(!uuid.safeParse(id).success||!/^[a-f0-9]{64}$/.test(nonce)||!/^\d{10}$/.test(expires)||!/^[a-f0-9]{64}$/.test(signature))return null;
 const expiration=Number(expires)*1000;
 if(expiration<=now||expiration>now+IDLE_MS+1000||!equal(signature,await digest(pepper,'session-signature',`${id}.${nonce}.${expires}`)))return null;
 return {id,nonce};
}
export function invitationAllowed(createdAt:number,accepted:boolean,revoked:boolean,now:number) {return !revoked && (accepted || (now>=createdAt&&now<createdAt+INVITATION_MS));}
export function nextFailure(failures:number,lockedUntil:number|null,now:number) {
 if(lockedUntil!==null&&lockedUntil>now)return {failures,lockedUntil};
 const next=(lockedUntil!==null?0:failures)+1;
 return {failures:Math.min(next,MAX_ATTEMPTS),lockedUntil:next>=MAX_ATTEMPTS?now+LOCK_MS:null};
}
