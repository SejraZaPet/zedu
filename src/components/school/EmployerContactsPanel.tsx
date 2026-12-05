import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import PracticeContactFields from './PracticeContactFields';
import { blankPracticeContact,practiceContactSchema,companyConnectionSchema,contactLinks,type EmployerContact } from '@/lib/practice-contacts';
import { readFormDraft,writeFormDraft,clearFormDraft } from '@/lib/form-draft';

export default function EmployerContactsPanel({target,level,schoolId,contacts,reload,disabled=false}:{target:string;level:'company'|'workplace';schoolId:string;contacts:EmployerContact[];reload:()=>Promise<void>;disabled?:boolean}){
 const key=`employer-dual-contact:${schoolId}:${level}:${target}`;
 const corporate=contacts.find(c=>c.kind==='corporate'&&!c.ended_at);
 const [draft,setDraft]=useState(()=>({...blankPracticeContact(),...readFormDraft<ReturnType<typeof blankPracticeContact>>(key)}));
 const [connection,setConnection]=useState(()=>readFormDraft<{company_phone:string;company_email:string}>(key+':corporate')??{company_phone:corporate?.phone??'',company_email:corporate?.email??''});
 const [primary,setPrimary]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const change=(v:typeof draft)=>{setDraft(v);writeFormDraft(key,v);};
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setError('');setNotice('');try{await action();await reload();setNotice('Kontakt byl uložen.');}catch(e){setError(e instanceof Error?e.message:'Kontakt se nepodařilo uložit.');}finally{setBusy(false);}};
 const save=()=>run(async()=>{const result=practiceContactSchema.safeParse(draft);if(!result.success)throw new Error(result.error.issues.map(i=>i.message).join(' '));const r=await supabase.rpc('save_employer_contact',{p_target:target,p_level:level,p_contact:result.data,p_primary:primary,p_kind:'person'});if(r.error)throw new Error(r.error.message);setDraft(blankPracticeContact());clearFormDraft(key);});
 const saveCorporate=()=>run(async()=>{const parsed=companyConnectionSchema.safeParse(connection);if(!parsed.success)throw new Error(parsed.error.issues.map(i=>i.message).join(' '));const normalized={company_phone:parsed.data.company_phone??'',company_email:parsed.data.company_email};const r=await supabase.rpc('save_employer_contact',{p_target:target,p_level:'company',p_kind:'corporate',p_contact:{contact_phone:normalized.company_phone,contact_email:normalized.company_email}});if(r.error)throw new Error(r.error.message);setConnection(normalized);clearFormDraft(key+':corporate');});
 return <section aria-label={level==='company'?'Firemní kontakty':'Pracovištní kontakty'} className="space-y-4 border-t border-border pt-4">
  <h3 className="font-semibold">{level==='company'?'Kontakty firmy':'Kontakty pracoviště'}</h3>
  {level==='company'&&<div className="space-y-3">{(['company_phone','company_email'] as const).map((k,i)=><div key={k}><Label htmlFor={`${target}-${k}`}>{['Firemní telefon','Firemní e-mail'][i]}</Label><Input id={`${target}-${k}`} type={i===0?'tel':'email'} maxLength={i===0?40:254} value={connection[k]} onChange={e=>{const v={...connection,[k]:e.target.value};setConnection(v);writeFormDraft(key+':corporate',v);}}/></div>)}<Button variant="outline" disabled={busy||disabled} onClick={()=>void saveCorporate()}>Uložit firemní spojení</Button><Button variant="ghost" disabled={busy} onClick={()=>{setConnection({company_phone:corporate?.phone??'',company_email:corporate?.email??''});clearFormDraft(key+':corporate');}}>Zrušit firemní spojení</Button></div>}
  <PracticeContactFields value={draft} onChange={change} prefix={`${level}-${target}`} company={level==='company'}/>
  <Label className="flex items-center gap-2"><Checkbox checked={primary} onCheckedChange={v=>setPrimary(v===true)}/>Hlavní kontakt</Label>
  <div className="flex flex-wrap gap-2"><Button disabled={busy||disabled} onClick={()=>void save()}>Uložit kontakt</Button><Button variant="ghost" disabled={busy} onClick={()=>{setDraft(blankPracticeContact());clearFormDraft(key);}}>Zrušit kontakt</Button></div>
  {contacts.map(c=>{const links=contactLinks(c);return <div key={c.id} className="border-b border-border py-2 text-sm space-y-2 break-words"><strong>{c.kind==='corporate'?'Firemní spojení':c.name||'Kontakt'}{c.role&&` · ${c.role}`}{c.is_primary&&' · Hlavní'}{c.ended_at&&' · Ukončený'}</strong><div className="flex flex-wrap gap-3">{links.tel&&<a href={links.tel} className="text-primary underline break-all">{c.phone}</a>}{links.mailto&&<a href={links.mailto} className="text-primary underline break-all">{c.email}</a>}</div>{c.note&&<p>{c.note}</p>}{!c.ended_at&&c.kind==='person'&&<div className="flex flex-wrap gap-2">{!c.is_primary&&<Button variant="outline" size="sm" disabled={busy||disabled} onClick={()=>void run(async()=>{const r=await supabase.rpc('manage_employer_contact',{p_contact:c.id,p_action:'primary'});if(r.error)throw new Error(r.error.message);})}>Označit hlavní</Button>}<Button variant="ghost" size="sm" disabled={busy||disabled} onClick={()=>void run(async()=>{const r=await supabase.rpc('manage_employer_contact',{p_contact:c.id,p_action:'end'});if(r.error)throw new Error(r.error.message);})}>Ukončit kontakt</Button></div>}</div>;})}
  {error&&<p role="alert" className="text-destructive">{error}</p>}{notice&&<p role="status" className="text-muted-foreground text-sm">{notice}</p>}
 </section>;
}