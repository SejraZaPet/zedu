import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler } from './handler.ts';
import { sendWithRetry, SEND_INTERVAL_MS } from '../_shared/email-delivery.ts';
import { blockedRecipient, FROM_ADDRESS, maskedLogCopy, OTP_SUBJECT, otpEmail } from './email.ts';
// Public PIN/session operations; school operations validate the caller JWT in code.
const url=Deno.env.get('SUPABASE_URL');
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const anonKey=Deno.env.get('SUPABASE_ANON_KEY');
const pepper=Deno.env.get('PRACTICE_PORTAL_PEPPER')??'';
const resendKey=Deno.env.get('RESEND_API_KEY');
const serviceClient=()=>createClient(url!,serviceKey!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createHandler({pepper,
 sendCode:async(to,code)=>{
  if(!url||!serviceKey||!resendKey||blockedRecipient(to))return false;
  const db=serviceClient();const logged=maskedLogCopy();
  const {data:log}=await db.from('email_log').insert({recipient:to,subject:OTP_SUBJECT,email_type:'practice_portal_otp',status:'pending',html:logged.html,body_text:logged.text,from_address:FROM_ADDRESS,metadata:{}}).select('id').maybeSingle();
  const {html,text}=otpEmail(code);
  const res=await sendWithRetry({
   reserveSlot:async()=>{const {data,error}=await db.rpc('reserve_email_send_slot',{_interval_ms:SEND_INTERVAL_MS});if(error)throw error;return Number(data??0);},
   doFetch:()=>fetch('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${resendKey}`},body:JSON.stringify({from:FROM_ADDRESS,to:[to],subject:OTP_SUBJECT,html,text})}),
  });
  const body=await res.json().catch(()=>({})) as {id?:string;message?:string};
  if(log?.id)await db.from('email_log').update({status:res.ok?'sent':'failed',provider_message_id:body.id??null,error_message:res.ok?null:`Resend HTTP ${res.status}`,updated_at:new Date().toISOString()}).eq('id',log.id);
  return res.ok;
 },
 command:async(action,data)=>{
  if(!url||!serviceKey)throw new Error('Unavailable');
  const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await service.rpc('practice_portal_command',{p_action:action,p_data:data});
  if(result.error||!result.data)throw new Error('Unavailable');
  return result.data;
 },
 authorize:async(jwt,workplace)=>{
  if(!url||!anonKey)return null;
  const caller=createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await caller.auth.getClaims(jwt);
  if(error||!data?.claims?.sub)return null;
  const result=await caller.rpc('practice_employer_site',{p_site:workplace});
  return !result.error&&result.data===true?data.claims.sub:null;
 }
}));
