import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { digest,randomCode,randomPin,randomToken,RequestSchema,signSession,verifySession } from './security.ts';
export type Command = (action:string,data:Record<string,unknown>)=>Promise<Record<string,unknown>>;
export interface Dependencies { pepper:string; command:Command; authorize:(jwt:string,workplace:string)=>Promise<string|null>; now?:()=>number; sendCode?:(to:string,code:string)=>Promise<boolean>; }
const generic = 'Přístup se nepodařilo ověřit. Zkontrolujte přístupový list nebo kontaktujte školu. Po opakovaných pokusech vyčkejte 10 minut.';
export function createHandler(deps:Dependencies) {
 return async(req:Request):Promise<Response> => {
  const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==='OPTIONS')return new Response('ok',{headers});
  if(req.method!=='POST')return reply({error:generic},405);
  if(Number(req.headers.get('Content-Length')??0)>24000)return reply({error:generic},400);
  try {
   const raw=await req.text();if(raw.length>24000)return reply({error:generic},400);
   const parsed=RequestSchema.safeParse(JSON.parse(raw));if(!parsed.success)return reply({error:generic},400);
   const body=parsed.data;const now=deps.now?.()??Date.now();
   if(deps.pepper.length<32)return reply({error:'Přístup pracovišť zatím není aktivován. Kontaktujte školu.'},503);
   if(body.action==='generate'||body.action==='revoke'||body.action==='status'||body.action==='require_email_on'||body.action==='require_email_off'||body.action==='reset_email') {
    const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return reply({error:generic},401);
    const actor=await deps.authorize(auth.slice(7),body.workplaceId);if(!actor)return reply({error:generic},403);
    const token=randomToken(),pin=randomPin();
    const result=await deps.command(body.action,{workplace_id:body.workplaceId,actor_id:actor,token_hash:await digest(deps.pepper,'invitation',token),pin_hash:await digest(deps.pepper,`pin:${await digest(deps.pepper,'invitation',token)}`,pin)});
    if(!result.ok)return reply({error:body.action==='generate'?'Přístup již existuje nebo není dostupný. Před novým listem zrušte předchozí přístup.':generic},409);
    return reply(body.action==='generate'?{...result,token,pin}:result);
   }
   if(body.action==='open'||body.action==='login'||body.action==='otp_send'||body.action==='otp_verify') {
    // The gateway supplies the source address; never store/log a readable address.
    const network=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'unknown';
    const allowed=await deps.command('throttle',{key_hash:await digest(deps.pepper,'request-network',network)});
    if(!allowed.ok)return reply({error:generic},401);
    const tokenHash=await digest(deps.pepper,'invitation',body.token);
    if(body.action==='open'){await deps.command('open',{token_hash:tokenHash});return reply({ok:true});}
    const pinHash=await digest(deps.pepper,`pin:${tokenHash}`,body.pin);
    if(body.action==='otp_send'){
     // Same answer for wrong PIN, foreign e-mail, limit or failed delivery: nothing is disclosed.
     const code=randomCode();
     const result=await deps.command('otp_send',{token_hash:tokenHash,pin_hash:pinHash,email:body.email??null,responsible_name:body.responsibleName??null,code_hash:await digest(deps.pepper,`otp:${tokenHash}`,code)});
     if(!result.ok||typeof result.send_to!=='string')return reply({error:generic},401);
     if(!(await deps.sendCode?.(result.send_to,code)))return reply({error:generic},401);
     return reply({ok:true,emailMasked:result.email_masked});
    }
    const id=crypto.randomUUID(),nonce=randomToken();
    if(body.action==='otp_verify'){
     const result=await deps.command('otp_verify',{token_hash:tokenHash,pin_hash:pinHash,code_hash:await digest(deps.pepper,`otp:${tokenHash}`,body.code),session_id:id,nonce_hash:await digest(deps.pepper,'session-nonce',nonce)});
     if(!result.ok)return reply({error:generic},401);
     return reply({...result,session:await signSession(deps.pepper,id,nonce,now)});
    }
    const result=await deps.command('login',{token_hash:tokenHash,pin_hash:pinHash,session_id:id,nonce_hash:await digest(deps.pepper,'session-nonce',nonce)});
    if(!result.ok)return reply({error:generic},401);
    if(result.otp_required)return reply({ok:true,otpRequired:true,emailKnown:result.email_known===true,workplace_name:result.workplace_name});
    return reply({...result,session:await signSession(deps.pepper,id,nonce,now)});
   }
   if(!('session' in body))return reply({error:generic},400);
   const session=await verifySession(deps.pepper,body.session,now);if(!session)return reply({error:generic},401);
   const data:Record<string,unknown>={session_id:session.id,nonce_hash:await digest(deps.pepper,'session-nonce',session.nonce)};
   if(body.action==='weeks')data.student_id=body.studentId;
   if(body.action==='confirm')Object.assign(data,{week_id:body.weekId,grade:body.grade,not_graded:body.notGraded,evaluation:body.evaluation,responsible_name:body.responsibleName,confirmed_hours:body.confirmedHours});
   if(body.action==='edit_day')Object.assign(data,{week_id:body.weekId,entry_id:body.entryId,time_from:body.absent?null:body.timeFrom,time_to:body.absent?null:body.timeTo,absent:body.absent,responsible_name:body.responsibleName,note:body.note});
   if(body.action==='return')Object.assign(data,{week_id:body.weekId,reason:body.reason,responsible_name:body.responsibleName});
   const result=await deps.command(body.action,data);if(!result.ok)return reply({error:generic},401);
   return reply(body.action==='logout'?{ok:true}:{...result,session:await signSession(deps.pepper,session.id,session.nonce,now)});
  } catch {return reply({error:generic},400);} // Never log bodies, tokens, PINs or personal data.
 };
}
