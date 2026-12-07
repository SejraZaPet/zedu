import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { pickInitialPortalWeek, groupPortalStudentsByClass } from '@/lib/practice-portal-view';
import { Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle } from '@/components/ui/dialog';
import { invitationToken, portalRequest, readPortalSession, savePortalSession, totalWeekHours, PORTAL_IDLE_MS, PortalAccessError, type PortalStudent, type PortalWeek, type PortalResult } from '@/lib/practice-portal';
import { compareStudents, normalizeStudentName, studentNameParts } from '@/lib/student-name';

/** Portal shows workplaces „Jméno Příjmení“ (list and detail alike). */
const portalStudentName = (s:PortalStudent) => {const {first_name,last_name,email}=studentNameParts(s);return [first_name,last_name].filter(Boolean).join(' ')||email||'Žák';};
import { PracticePill, PracticeStat, type PracticeTone } from '@/components/practice/PracticeVisual';
import { practiceGradeLabel } from '@/lib/practice-reviews';

const date = (v:string) => new Date(`${v}T12:00:00`).toLocaleDateString('cs-CZ');
const weekState = (week:PortalWeek):{label:string;tone:PracticeTone} => week.confirmation ? {label:'Potvrzeno',tone:'ok'} : week.status==='submitted' ? {label:'Čeká',tone:'wait'} : week.status==='draft'&&week.return_reason&&!week.return_resubmitted_at ? {label:'Vráceno',tone:'back'} : {label:'Rozpracováno',tone:'off'};

export default function PracticeWorkplaceInvitation() {
  const [token] = useState(()=>invitationToken(window.location.hash));
  const [session,setSession] = useState(()=>{try{return readPortalSession(sessionStorage);}catch{return null;}});
  const [pin,setPin] = useState('');
  const [studentFilter,setStudentFilter] = useState<'all'|'pending'>('all');
  const [otpStep,setOtpStep] = useState<null|'email'|'send'|'code'>(null);
  const [otpEmail,setOtpEmail] = useState('');
  const [otpName,setOtpName] = useState('');
  const [otpCode,setOtpCode] = useState('');
  const [otpMasked,setOtpMasked] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [workplace,setWorkplace] = useState('');
  const [students,setStudents] = useState<PortalStudent[]>([]);
  const [student,setStudent] = useState<PortalStudent|null>(null);
  const [weeks,setWeeks] = useState<PortalWeek[]>([]);
  const [week,setWeek] = useState<PortalWeek|null>(null);
  const [name,setName] = useState('');
  const [grade,setGrade] = useState('');
  const [evaluation,setEvaluation] = useState('');
  const [hoursAccepted,setHoursAccepted] = useState(false);
  const [returnOpen,setReturnOpen] = useState(false);
  const [returnReason,setReturnReason] = useState('');
  const [returnName,setReturnName] = useState('');
  const lastActivity = useRef(Date.now());
  const sessionRef = useRef(session); sessionRef.current=session;
  const replaceSession = (value:string|null)=>{sessionRef.current=value;setSession(value);savePortalSession(value);lastActivity.current=Date.now();};
  const clear = ()=>{replaceSession(null);setStudents([]);setStudent(null);setWeeks([]);setWeek(null);setName('');setGrade('');setEvaluation('');setHoursAccepted(false);setPin('');setWorkplace('');setOtpStep(null);setOtpCode('');};
  const update = (r:PortalResult)=>{if(r.session)replaceSession(r.session);if(r.workplace_name)setWorkplace(r.workplace_name);};
  const act = async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');setNotice('');try{await fn();}catch(e){if(e instanceof PortalAccessError&&e.expired)clear();setError(e instanceof Error?e.message:'Operace se nezdařila.');}finally{setBusy(false);}};
  const loadStudents = async(current:string)=>{const r=await portalRequest({action:'students',session:current});update(r);setStudents((r.students??[]).map(normalizeStudentName).sort(compareStudents));};
  useEffect(()=>{
    const robots=document.createElement('meta');robots.name='robots';robots.content='noindex, nofollow, noarchive';document.head.append(robots);
    const referrer=document.createElement('meta');referrer.name='referrer';referrer.content='no-referrer';document.head.append(referrer);
    const oldTitle=document.title;document.title='Přístup pracoviště | Bezli';
    // Remove secret from address bar before any request; this page is outside the auth shell and assistant.
    window.history.replaceState(null,'',window.location.pathname);
    if(token)void portalRequest({action:'open',token}).catch(()=>{});
    const current=sessionRef.current;
    if(current){setBusy(true);void loadStudents(current).catch(()=>{clear();setError('Relace skončila. Otevřete znovu odkaz z přístupového listu.');}).finally(()=>setBusy(false));}
    const timer=window.setInterval(()=>{if(sessionRef.current&&Date.now()-lastActivity.current>=PORTAL_IDLE_MS){clear();setError('Relace skončila po 30 minutách nečinnosti. Otevřete znovu přístupový list.');}},15000);
    return ()=>{clearInterval(timer);robots.remove();referrer.remove();document.title=oldTitle;};
    // Mount captures invitation once; refresh never reopens the invitation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const chooseStudent = (s:PortalStudent)=>void act(async()=>{const current=sessionRef.current;if(!current)return;const r=await portalRequest({action:'weeks',session:current,studentId:s.id});update(r);const list=r.weeks??[];setStudent(s);setWeeks(list);const first=pickInitialPortalWeek(list);if(first)chooseWeek(first);else setWeek(null);});
  const chooseWeek = (w:PortalWeek)=>{setWeek(w);setName('');setGrade('');setEvaluation('');setHoursAccepted(false);setReturnOpen(false);setReturnReason('');setReturnName('');setNotice('');setError('');};
  const logout = ()=>void act(async()=>{const current=sessionRef.current;try{if(current)await portalRequest({action:'logout',session:current});}finally{clear();setNotice('Jste odhlášeni. Pro další přihlášení otevřete přístupový list.');}});
  const sendCode = (withEmail:boolean)=>void act(async()=>{const r=await portalRequest({action:'otp_send',token,pin,termsAccepted:true,privacyAcknowledged:true,...(withEmail?{email:otpEmail.trim(),responsibleName:otpName.trim()}:{})});setOtpMasked(r.emailMasked??'');setOtpCode('');setOtpStep('code');setNotice('Kód jsme odeslali. Platí 10 minut.');});
  const verifyCode = ()=>void act(async()=>{const r=await portalRequest({action:'otp_verify',token,pin,code:otpCode});if(!r.session)throw new Error('Přístup se nepodařilo ověřit.');update(r);if(r.responsible_name){setName(r.responsible_name);setReturnName(r.responsible_name);}setPin('');setOtpStep(null);setOtpCode('');await loadStudents(r.session);});
  const renderOtp = ()=>otpStep==='email'?<form className="space-y-4" onSubmit={e=>{e.preventDefault();sendCode(true);}}>
    <p className="text-sm text-muted-foreground">Při prvním přihlášení ověříme e-mail odpovědné osoby. Na něj budeme posílat přihlašovací kódy.</p>
    <div className="space-y-2"><Label htmlFor="otp-name">Jméno a příjmení odpovědné osoby</Label><Input id="otp-name" className="h-12 text-base" autoComplete="name" required minLength={2} maxLength={120} value={otpName} onChange={e=>setOtpName(e.target.value)}/></div>
    <div className="space-y-2"><Label htmlFor="otp-email">E-mail odpovědné osoby</Label><Input id="otp-email" className="h-12 text-base" type="email" inputMode="email" autoComplete="email" required maxLength={254} value={otpEmail} onChange={e=>setOtpEmail(e.target.value)}/></div>
    <p className="text-xs leading-5 text-muted-foreground">Jméno a e-mail zpracovává škola pro přihlášení pracoviště a u potvrzení, hodnocení a vrácení týdnů žáka. Změnu e-mailu provádí škola.</p>
    <Button className="practice-button min-h-12 w-full" type="submit" disabled={busy||otpName.trim().length<2||!otpEmail.includes('@')}>{busy?'Odesílám…':'Poslat kód na e-mail'}</Button>
  </form>:otpStep==='send'?<div className="space-y-4"><p>Pro dokončení přihlášení pošleme 6místný kód na e-mail uložený u pracoviště.</p><Button className="practice-button min-h-12 w-full" disabled={busy} onClick={()=>sendCode(false)}>{busy?'Odesílám…':'Poslat kód na e-mail'}</Button></div>
  :<form className="space-y-4" onSubmit={e=>{e.preventDefault();verifyCode();}}>
    <div className="space-y-2"><Label htmlFor="otp-code">Kód z e-mailu{otpMasked?` (${otpMasked})`:''}</Label><Input id="otp-code" className="h-14 text-center text-2xl tracking-[.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/\D/g,'').slice(0,6))}/></div>
    <p className="text-xs text-muted-foreground">Kód platí 10 minut. Po pěti chybných pokusech je přístup na 10 minut zamčen.</p>
    <Button className="practice-button min-h-12 w-full" type="submit" disabled={busy||otpCode.length!==6}>{busy?'Ověřuji…':'Přihlásit se'}</Button>
    <Button type="button" variant="outline" className="min-h-12 w-full" disabled={busy} onClick={()=>sendCode(!!otpEmail)}>Poslat nový kód</Button>
  </form>;
  const appendPin = (digit:string)=>setPin(value=>(value+digit).slice(0,8));
  return <div className="practice-visual min-h-dvh bg-background text-foreground">
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5"><Link to="/" className="font-heading text-2xl font-bold">Bezli</Link><span className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck/>Digitální deník · pracoviště</span></div></header>
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-5">
      <div className="practice-toolbar"><div><p className="practice-eyebrow">Digitální deník praxe</p><h1 className="practice-title">{session?workplace||'Pracoviště':'Přístup pracoviště'}</h1></div>{session&&<Button className="practice-button-outline" variant="outline" disabled={busy} onClick={logout}><LogOut/>Odhlásit se</Button>}</div>
      {error&&<p role="alert" className="break-words text-destructive">{error}</p>}{notice&&<p role="status" className="text-muted-foreground">{notice}</p>}
      {!session?<section className="practice-card practice-login-card space-y-5"><div className="text-center"><p className="practice-eyebrow">Bezpečný přístup</p><h2 className="practice-section-title">Přihlášení pracoviště</h2></div>{token&&otpStep?renderOtp():token?<form className="space-y-5" onSubmit={e=>{e.preventDefault();void act(async()=>{const r=await portalRequest({action:'login',token,pin,termsAccepted:true,privacyAcknowledged:true});if(r.otpRequired){setOtpStep(r.emailKnown?'send':'email');return;}if(!r.session)throw new Error('Přístup se nepodařilo ověřit.');update(r);setPin('');await loadStudents(r.session);});}}>
        <div className="space-y-3"><Label htmlFor="workplace-pin">PIN z přístupového listu</Label><div className="practice-pin-dots" aria-hidden="true">{Array.from({length:8},(_,index)=><span key={index} className={`practice-pin-dot ${index<pin.length?'practice-pin-dot--filled':''}`}/>)}</div><Input id="workplace-pin" className="text-center text-lg tracking-[.5em]" type="password" inputMode="numeric" autoComplete="off" maxLength={8} pattern="[0-9]{8}" required value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/></div>
        <div className="practice-keypad" aria-label="Číselná klávesnice">{[1,2,3,4,5,6,7,8,9].map(n=><button type="button" key={n} onClick={()=>appendPin(String(n))}>{n}</button>)}<span aria-hidden="true"/><button type="button" onClick={()=>appendPin('0')}>0</button><button type="button" aria-label="Smazat poslední číslici" onClick={()=>setPin(value=>value.slice(0,-1))}>←</button></div>
        <p className="text-sm leading-6 text-muted-foreground">Přihlášením berete na vědomí <Link to="/podminky" target="_blank" rel="noreferrer" className="underline">podmínky používání</Link> a <Link to="/gdpr" target="_blank" rel="noreferrer" className="underline">informace o zpracování údajů žáků</Link>.</p>
        <Button className="practice-button w-full" type="submit" disabled={busy||pin.length!==8}>{busy?'Ověřuji…':'Přihlásit se PINem'}</Button>
      </form>:<p className="text-muted-foreground">Otevřete odkaz nebo QR kód z přístupového listu vydaného školou.</p>}</section>:<>
        {!student?<section className="space-y-4"><div className="practice-toolbar"><h2 className="practice-section-title">Žáci na pracovišti</h2><Button className="practice-button-outline" variant="outline" size="icon" aria-label="Obnovit žáky" disabled={busy} onClick={()=>void act(async()=>{const current=sessionRef.current;if(current)await loadStudents(current);})}><RefreshCw/></Button></div>{students.length>0&&(()=>{const n=(m:string)=>students.filter(s=>s.rezim_rotace===m).length;const every=n('kazdy');const pending=students.reduce((sum,s)=>sum+(s.pocet_cekajicich_tydnu??0),0);return <div className="practice-stats grid-cols-2 sm:grid-cols-4"><PracticeStat label="Žáci v lichém týdnu" value={n('liche')}/><PracticeStat label="Žáci v sudém týdnu" value={n('sude')}/>{every>0&&<PracticeStat label="Každý týden" value={every}/>}<button type="button" className="practice-stat-button min-h-11 rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" aria-pressed={studentFilter==='pending'} data-active={studentFilter==='pending'} onClick={()=>setStudentFilter(f=>f==='pending'?'all':'pending')}><PracticeStat label="Týdny čekají na vyřízení" tone={pending?'wait':undefined} value={pending}/></button></div>;})()}{!students.length&&!busy&&<p className="practice-card text-muted-foreground">V aktuálním turnusu nejsou přiřazeni žádní žáci.</p>}{(()=>{const shown=studentFilter==='pending'?students.filter(s=>(s.pocet_cekajicich_tydnu??0)>0):students;if(students.length&&!shown.length)return <p className="practice-card text-muted-foreground">V tomto filtru nic není. <Button variant="link" className="min-h-11 px-1" onClick={()=>setStudentFilter('all')}>Zobrazit vše ({students.length})</Button></p>;return groupPortalStudentsByClass(shown).map(g=><section key={g.className} className="space-y-3"><h3 className="font-heading text-lg font-bold">{g.className} <span className="text-sm font-normal text-muted-foreground">· {g.students.length} {g.students.length===1?'žák':g.students.length<5?'žáci':'žáků'}</span></h3><div className="practice-employer-grid">{g.students.map(s=><article key={s.id} className="practice-employer-card"><div><h3>{portalStudentName(s)}</h3><p className="text-sm text-muted-foreground">{s.class_name}</p>{(s.pocet_cekajicich_tydnu??0)>0&&<div className="mt-2"><PracticePill tone="wait">{(s.pocet_cekajicich_tydnu??0)>1?`Týden odeslán ke kontrole (${s.pocet_cekajicich_tydnu})`:'Týden odeslán ke kontrole'}</PracticePill></div>}</div><p className="text-sm">{date(s.valid_from)} – {date(s.valid_to)}</p><Button className="practice-button-outline mt-auto" variant="outline" disabled={busy} onClick={()=>chooseStudent(s)}>Otevřít deník</Button></article>)}</div></section>);})()}</section>:
        <section className="space-y-5"><Button variant="ghost" onClick={()=>{setWeek(null);setStudent(null);}} disabled={busy}><ArrowLeft/>Žáci pracoviště</Button><div className="practice-hero"><p className="practice-eyebrow">{student.class_name}</p><h2 className="practice-title">{portalStudentName(student)}</h2></div>{weeks.length>0&&<div className="space-y-2"><Label htmlFor="portal-week">Týden</Label><select id="portal-week" className="h-12 w-full rounded-md border border-input bg-background px-3 text-base" value={week?.id??''} disabled={busy} onChange={e=>{const w=weeks.find(x=>x.id===e.target.value);if(w)chooseWeek(w);}}>{weeks.map(w=><option key={w.id} value={w.id}>Týden od {date(w.week_start)} · {weekState(w).label}</option>)}</select></div>}
          {!week?<div className="space-y-3">{!weeks.length&&<p className="practice-card text-muted-foreground">Žák zatím nemá zapsané týdny.</p>}{weeks.map(w=>{const state=weekState(w);return <article key={w.id} className="practice-card practice-toolbar"><div><h3 className="font-heading text-lg font-bold">Týden od {date(w.week_start)}</h3><p className="text-sm text-muted-foreground">{totalWeekHours(w).toLocaleString('cs-CZ')} h · {w.entries.length} zápisů</p></div><div className="practice-actions"><PracticePill tone={state.tone}>{state.label}</PracticePill><Button className="practice-button-outline" variant="outline" onClick={()=>chooseWeek(w)}>Detail týdne</Button></div></article>;})}</div>:
          <><div className="practice-stats grid-cols-2"><PracticeStat label="Odpracováno" tone="ok" value={`${totalWeekHours(week).toLocaleString('cs-CZ')} h`}/><PracticeStat label="Nepřítomnost" value={new Set(week.entries.filter(e=>e.absent).map(e=>e.work_date)).size}/></div><section className="space-y-3"><h3 className="practice-section-title">Týden od {date(week.week_start)}</h3>{week.entries.map(e=><article key={e.id} className={`practice-day-row${e.absent?" practice-day-row--absent":""}`}><div className="practice-day-head"><span className="flex flex-wrap items-center gap-2">{date(e.work_date)}{e.absent&&<PracticePill tone="back">Nepřítomen</PracticePill>}</span><span>{e.absent?'Žák nebyl na praxi':`${e.time_from.slice(0,5)} – ${e.time_to.slice(0,5)} · ${e.hours.toLocaleString('cs-CZ')} h`}</span></div><p className="practice-entry-text">{e.absent?(e.description?`Důvod: ${e.description}`:'Bez uvedeného důvodu.'):(e.description||'Bez popisu')}</p></article>)}</section>
            {week.return_reason&&week.status==='draft'&&!week.return_resubmitted_at&&<div className="practice-return-banner"><strong>Vráceno k doplnění · {week.return_source==='school'?'škola':'pracoviště'}</strong><p>{week.return_reason}</p></div>}
            {week.invalid_confirmation&&<details className="practice-invalid-review"><summary className="min-h-11 cursor-pointer content-center">Původní hodnocení · neplatné po vrácení</summary><p>Známka: {practiceGradeLabel(week.invalid_confirmation)}</p><p>{week.invalid_confirmation.evaluation||'Bez slovního hodnocení'}</p><p>Původně potvrdil/a: {week.invalid_confirmation.responsible_name}</p></details>}
            {week.confirmation?<section className="practice-confirmation space-y-2"><h4 className="flex items-center gap-2 font-semibold"><Check/>Potvrzeno · {week.confirmation.confirmed_hours.toLocaleString('cs-CZ')} h</h4><p>Známka: {practiceGradeLabel(week.confirmation)}</p>{week.confirmation.evaluation?<p className="whitespace-pre-wrap break-words">{week.confirmation.evaluation}</p>:<p className="text-sm">Bez slovního hodnocení</p>}<p className="text-sm">Potvrdil/a: {week.confirmation.responsible_name}</p></section>:week.status==='submitted'?<form className="practice-card space-y-5" onSubmit={e=>{e.preventDefault();void act(async()=>{const current=sessionRef.current;if(!current||!hoursAccepted)return;const r=await portalRequest({action:'confirm',session:current,weekId:week.id,grade:grade==='N'?null:Number(grade),notGraded:grade==='N',evaluation,responsibleName:name,confirmedHours:totalWeekHours(week)});update(r);if(!r.confirmation)throw new Error('Potvrzení nebylo uloženo.');const updated={...week,confirmation:r.confirmation};setWeek(updated);setWeeks(rows=>rows.map(w=>w.id===week.id?updated:w));setName('');setEvaluation('');setGrade('');setNotice('Hodiny a hodnocení byly potvrzeny.');});}}>
              <div><p className="practice-eyebrow">Povinné hodnocení</p><h4 className="practice-section-title">Hodnocení týdne</h4></div>
              <div className="space-y-2"><Label htmlFor="responsible-name">Jméno potvrzující osoby</Label><Input id="responsible-name" required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></div>
              <div className="space-y-2"><Label>Známka</Label><div className="practice-grade-picker" role="group" aria-label="Známka">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-pressed={grade===String(n)} onClick={()=>setGrade(String(n))}>{n}</button>)}<button type="button" aria-label="N – nehodnoceno" aria-pressed={grade==='N'} onClick={()=>setGrade('N')}>N</button></div></div>
              <div className="space-y-2"><Label htmlFor="workplace-evaluation">Slovní hodnocení (nepovinné)</Label><Textarea id="workplace-evaluation" maxLength={10000} rows={4} value={evaluation} onChange={e=>setEvaluation(e.target.value)}/></div>
              <div className="flex items-start gap-3"><Checkbox id="confirmed-hours" checked={hoursAccepted} onCheckedChange={v=>setHoursAccepted(v===true)}/><Label htmlFor="confirmed-hours" className="leading-6">Potvrzuji uvedenou docházku v rozsahu {totalWeekHours(week).toLocaleString('cs-CZ')} hodin a závazné hodnocení.</Label></div>
              <div className="practice-sticky-actions"><Button className="practice-button w-full" type="submit" disabled={busy||!hoursAccepted||!grade||name.trim().length<2}><Check/>Potvrdit týden</Button></div>
            </form>:<p className="practice-card text-muted-foreground">Týden ještě nebyl odeslán k potvrzení.</p>}
            {['submitted','confirmed'].includes(week.status)&&<Button className="practice-button-outline" variant="outline" disabled={busy} onClick={()=>setReturnOpen(true)}>Vrátit k doplnění</Button>}
            <Dialog open={returnOpen} onOpenChange={value=>{if(!busy){setReturnOpen(value);if(!value){setReturnReason('');setReturnName('');}}}}><DialogContent><DialogHeader><DialogTitle>Vrátit týden žákovi?</DialogTitle><DialogDescription>Uveďte konkrétní důvod. Původní hodnocení se stane neplatným a po úpravě bude potřeba nové potvrzení.</DialogDescription></DialogHeader><div className="space-y-2"><Label htmlFor="return-responsible">Jméno odpovědné osoby *</Label><Input id="return-responsible" value={returnName} maxLength={120} disabled={busy} onChange={e=>setReturnName(e.target.value)}/></div><div className="space-y-2"><Label htmlFor="return-reason">Důvod vrácení *</Label><Textarea id="return-reason" rows={4} value={returnReason} maxLength={2000} disabled={busy} onChange={e=>setReturnReason(e.target.value)}/></div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setReturnOpen(false)}>Zrušit</Button><Button variant="destructive" disabled={busy||!returnReason.trim()||returnName.trim().length<2} onClick={()=>void act(async()=>{const current=sessionRef.current;if(!current)return;const r=await portalRequest({action:'return',session:current,weekId:week.id,reason:returnReason.trim(),responsibleName:returnName.trim()});update(r);if(!r.returned)throw new Error('Týden se nepodařilo vrátit.');const updated:PortalWeek={...week,status:'draft',confirmation:null,invalid_confirmation:week.confirmation?{...week.confirmation,invalidated_at:new Date().toISOString()}:week.invalid_confirmation,return_reason:returnReason.trim(),return_source:'workplace',return_resubmitted_at:null};setWeek(updated);setWeeks(rows=>rows.map(w=>w.id===week.id?updated:w));setReturnOpen(false);setReturnReason('');setReturnName('');setNotice('Týden byl vrácen žákovi k doplnění.');})}>Vrátit s důvodem</Button></DialogFooter></DialogContent></Dialog>
          </>}
        </section>}
      </>}
    </main>
  </div>;
}
