import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler } from './handler.ts';
// Public PIN/session operations; school operations validate the caller JWT in code.
const url=Deno.env.get('SUPABASE_URL');
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const anonKey=Deno.env.get('SUPABASE_ANON_KEY');
const pepper=Deno.env.get('PRACTICE_PORTAL_PEPPER')??'';
Deno.serve(createHandler({pepper,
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
