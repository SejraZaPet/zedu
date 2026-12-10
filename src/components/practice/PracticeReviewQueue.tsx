import { loadEmployerEdits } from '@/lib/practice-employer-edits-load';
import { employerEditText, type EmployerEdit } from '@/lib/practice-employer-edits';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { CheckCheck, RefreshCw, Undo2 } from 'lucide-react';
import { practiceFieldLabel } from '@/lib/practice-permissions';
import { PracticeWeekReviews } from './PracticeWeekReviews';
import PracticeReturnWeekButton from './PracticeReturnWeekButton';
import PracticeAttachments from './PracticeAttachments';
import type { Tables } from '@/integrations/supabase/types';
import { compareStudents } from '@/lib/student-name';
import { loadPracticeReviewQueue, type PracticeQueueRow } from '@/lib/practice-data';
import { loadPracticeRoster, practiceRosterNameMap, type NamedPracticeRosterRow } from '@/lib/practice-student-names';
import { PracticePill, PracticeStat, type PracticeTone } from './PracticeVisual';
import { filterPracticeQueue, practiceCheckCandidates, practiceQueueState, PRACTICE_QUEUE_STATE_LABELS, type PracticeQueueFilter } from '@/lib/practice-review-queue';
import { practiceGradeLabel } from '@/lib/practice-reviews';
import { setPracticeWeekChecks } from '@/lib/practice-week-checks';

const weekDate = (value:string) => new Date(`${value}T12:00Z`).toLocaleDateString('cs-CZ');
const weekRange = (value:string) => {const end=new Date(`${value}T12:00Z`);end.setUTCDate(end.getUTCDate()+4);return `Týden ${weekDate(value)} – ${weekDate(end.toISOString().slice(0,10))}`;};
const overdueText = (count:number) => `⚠ ${count} ${count === 1 ? 'týden' : count < 5 ? 'týdny' : 'týdnů'} čeká déle než 7 dnů`;
const stateTone = (row:PracticeQueueRow):PracticeTone => {const state=practiceQueueState(row);return state==='returned'?'back':state==='waiting'?'wait':'ok';};

export default function PracticeReviewQueue({ classes, fields }:{ classes:{id:string;name:string}[]; fields:Record<string,string[]> }) {
  const [rows,setRows] = useState<PracticeQueueRow[]>([]);
  const [edits,setEdits] = useState<Map<string,EmployerEdit[]>>(new Map());
  const [entries,setEntries] = useState<Tables<'practice_diary_entries'>[]>([]);
  const [students,setStudents] = useState<NamedPracticeRosterRow[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [classId,setClassId] = useState('all');
  const [field,setField] = useState('all');
  const [status,setStatus] = useState<PracticeQueueFilter>('all');
  const [open,setOpen] = useState('');
  const [invalidBefore,setInvalidBefore] = useState<string|null>(null);
  const [selected,setSelected] = useState<Set<string>>(new Set());
  const [confirmChecks,setConfirmChecks] = useState(false);
  const [checkBusy,setCheckBusy] = useState(false);
  const [checkNotice,setCheckNotice] = useState('');
  const [lastChecked,setLastChecked] = useState<string[]>([]);
  const load = useCallback(async()=>{
    setLoading(true); setError('');setSelected(new Set());
    try {
      setRows(await loadPracticeReviewQueue(classes.map(c=>c.id)));
      const roster = await Promise.all(classes.map(c=>supabase.rpc('practice_rotation_roster',{p_class:c.id})));
      if(roster.some(r=>r.error)) throw new Error('Jména žáků se nepodařilo načíst.');
      setStudents((await Promise.all(roster.map(r=>loadPracticeRoster(r.data??[])))).flat());
    } catch(e) { setError(e instanceof Error?e.message:'Načtení selhalo.'); }
    finally { setLoading(false); }
  },[classes]);
  useEffect(()=>{void load();},[load]);
  const show = async(id:string)=>{
    setOpen(id); setEntries([]);setInvalidBefore(null);
    const [r,returns] = await Promise.all([
      supabase.from('practice_diary_entries').select('*').eq('week_id',id).order('work_date').order('time_from'),
      supabase.from('practice_week_returns').select('returned_at').eq('week_id',id).order('returned_at',{ascending:false}).limit(1),
    ]);
    if(r.error) setError('Denní zápisy se nepodařilo načíst.'); else {setEntries(r.data??[]);setEdits(await loadEmployerEdits((r.data??[]).map(x=>x.id)));}
    if(!returns.error)setInvalidBefore(returns.data?.[0]?.returned_at??null);
  };
  const names = practiceRosterNameMap(students);
  const studentFor = (id:string) => students.find(s=>s.student_id===id)??{student_id:id};
  const visible = rows.filter(r=>(classId==='all'||r.class_id===classId)&&(field==='all'||fields[r.class_id]?.includes(field)));
  const filtered = filterPracticeQueue(visible,status).sort((a,b)=>compareStudents(studentFor(a.student_id),studentFor(b.student_id))||a.week_start.localeCompare(b.week_start)||a.week_id.localeCompare(b.week_id));
  const candidates = practiceCheckCandidates(filtered);
  const selectedRows = rows.filter(row=>selected.has(row.week_id));
  const overdue = rows.filter(r=>r.overdue).length;
  const stateLabel = (row:PracticeQueueRow) => PRACTICE_QUEUE_STATE_LABELS[practiceQueueState(row)];
  const gradeLabel = (row:PracticeQueueRow) => row.reviewed?practiceGradeLabel(row):'Bez hodnocení';
  const details = (row:PracticeQueueRow) => `${Number(row.hours).toLocaleString('cs-CZ')} h · ${row.day_count} ${row.day_count===1?'odpracovaný den':row.day_count>=2&&row.day_count<=4?'odpracované dny':'odpracovaných dnů'}`;
  const toggle = (id:string,value:boolean)=>setSelected(current=>{const next=new Set(current);if(value){if(next.size>=200){setError('Najednou lze označit nejvýše 200 týdnů.');return current;}next.add(id);}else next.delete(id);return next;});
  const toggleAll = ()=>{if(candidates.length&&candidates.every(row=>selected.has(row.week_id)))setSelected(new Set());else setSelected(new Set(candidates.slice(0,200).map(row=>row.week_id)));};
  const runChecks = async(ids:string[],checked:boolean)=>{
    setCheckBusy(true);setError('');setCheckNotice('');
    try{const result=await setPracticeWeekChecks(ids,checked);const changed=result.filter(row=>row.changed).map(row=>row.week_id);const skipped=result.filter(row=>!row.changed);const reasons=[...new Set(skipped.map(row=>row.reason))].join(' ');if(checked){setLastChecked(changed);setCheckNotice(`Označeno jako zkontrolované: ${changed.length}. ${skipped.length?`Vyřazeno: ${skipped.length}. ${reasons}`:''}`);}else{setLastChecked([]);setCheckNotice(`Kontrola byla zrušena u ${changed.length} týdnů.`);}setConfirmChecks(false);await load();}
    catch(e){setError(e instanceof Error?e.message:'Kontrolu se nepodařilo uložit.');}finally{setCheckBusy(false);}
  };
  const selectionBox = (row:PracticeQueueRow) => {const eligible=practiceQueueState(row)==='rated';const reason=practiceQueueState(row)==='waiting'?'Nemá hodnocení pracoviště':practiceQueueState(row)==='checked'?'Už je zkontrolováno':'Vrácený týden nelze zkontrolovat';return <label className="practice-check-box" title={eligible?'Vybrat týden':reason}><Checkbox className="h-5 w-5" aria-label={`Vybrat ${names[row.student_id]??'žáka'}, ${weekRange(row.week_start)}`} checked={selected.has(row.week_id)} disabled={!eligible||checkBusy} onCheckedChange={value=>toggle(row.week_id,value===true)}/></label>;};
  const openRow = rows.find(row=>row.week_id===open);

  return <section className="practice-card space-y-5" aria-label="Kontrola deníků">
    <div className="practice-toolbar"><div><p className="practice-eyebrow">Kontrola praxe</p><h2 className="practice-section-title">Týdny žáků</h2></div><div className="practice-actions">{overdue>0&&<PracticePill tone="back" className="practice-overdue-pill">{overdueText(overdue)}</PracticePill>}<Button className="practice-button-outline" variant="outline" disabled={loading||checkBusy} onClick={()=>void load()}><RefreshCw/>Obnovit kontrolu</Button></div></div>
    <div className="practice-stats">{([['pending','Čeká na hodnocení','wait','waiting'],['reviewed','Hodnoceno, nezkontrolováno','neutral','rated'],['checked','Zkontrolováno','ok','checked'],['returned','Vráceno','back','returned']] as const).map(([f,label,tone,state])=><PracticeStat key={f} label={label} tone={tone} active={status===f} onClick={()=>{setStatus(status===f?'all':f);setSelected(new Set());}} value={rows.filter(r=>practiceQueueState(r)===state).length}/>)}</div>
    <div className="grid gap-3 sm:grid-cols-3"><SearchableSelect label="Třída ke kontrole" value={classId} onValueChange={value=>{setClassId(value);setSelected(new Set());}} options={[{value:'all',label:'Všechny dostupné třídy'},...classes.map(c=>({value:c.id,label:c.name}))]}/><SearchableSelect label="Obor ke kontrole" value={field} onValueChange={value=>{setField(value);setSelected(new Set());}} options={[{value:'all',label:'Všechny obory'},...[...new Set(Object.values(fields).flat())].map(f=>({value:f,label:practiceFieldLabel(f)}))]}/><SearchableSelect label="Stav kontroly" value={status} onValueChange={value=>{setStatus(value as PracticeQueueFilter);setSelected(new Set());}} options={[{value:'all',label:'Vše'},{value:'pending',label:'Čeká na hodnocení'},{value:'reviewed',label:'Hodnoceno, nezkontrolováno'},{value:'checked',label:'Zkontrolováno'},{value:'returned',label:'Vráceno'}]}/></div>
    <div className="practice-actions"><Button className="practice-button-outline" variant="outline" disabled={!candidates.length||checkBusy} onClick={toggleAll}>{candidates.length&&candidates.every(row=>selected.has(row.week_id))?'Zrušit výběr viditelných':'Vybrat vše viditelné'}</Button><span className="text-sm text-muted-foreground">Lze vybrat pouze hodnocené a dosud nezkontrolované týdny; ostatní se vyřadí s uvedeným důvodem.</span></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}{checkNotice&&<p role="status" className="text-sm text-muted-foreground">{checkNotice}</p>}
    {loading?<p role="status">Načítám týdny ke kontrole…</p>:!filtered.length?(status!=='all'?<div className="flex flex-wrap items-center gap-3"><p className="text-muted-foreground">V tomto filtru nic není.</p><Button className="practice-button-outline min-h-11" variant="outline" onClick={()=>{setStatus('all');setSelected(new Set());}}>Zobrazit vše ({rows.length})</Button></div>:<p className="text-muted-foreground">V posledních 90 dnech nejsou týdny odpovídající výběru.</p>):<>
      <div className="practice-table-wrap practice-review-table"><table className="w-full min-w-[1040px] text-left"><thead><tr><th className="px-2"><span className="sr-only">Výběr</span></th><th className="px-3">Žák</th><th className="px-3">Třída</th><th className="px-3">Týden</th><th className="px-3">Hodiny</th><th className="px-3">Dny</th><th className="px-3">Známka</th><th className="px-3">Stav</th><th className="px-3">Kontrola</th></tr></thead><tbody>{filtered.map(r=><tr key={r.week_id}><td className="px-2">{selectionBox(r)}</td><td className="px-3 font-bold">{names[r.student_id]??'Žák'}</td><td className="px-3">{classes.find(c=>c.id===r.class_id)?.name}</td><td className="px-3">{weekRange(r.week_start)}</td><td className="px-3">{Number(r.hours).toLocaleString('cs-CZ')} h</td><td className="px-3">{r.day_count}</td><td className="px-3 font-bold">{gradeLabel(r)}</td><td className="px-3"><PracticePill tone={stateTone(r)}>{stateLabel(r)}</PracticePill></td><td className="px-3"><Button className="practice-button-outline" size="sm" variant="outline" aria-expanded={open===r.week_id} onClick={()=>open===r.week_id?setOpen(''):void show(r.week_id)}>{open===r.week_id?'Zavřít týden':'Otevřít týden'}</Button></td></tr>)}</tbody></table></div>
      <div className="practice-week-review-cards">{filtered.map(r=><article key={r.week_id} className="practice-week-review-card"><div className="practice-toolbar"><div className="flex items-center gap-2">{selectionBox(r)}<strong>{names[r.student_id]??'Žák'}</strong></div><PracticePill tone={stateTone(r)}>{stateLabel(r)}</PracticePill></div><p className="text-muted-foreground">{classes.find(c=>c.id===r.class_id)?.name} · {weekRange(r.week_start)}</p><p><strong>{gradeLabel(r)}</strong> · {details(r)}</p><Button className="practice-button-outline min-h-11 w-full" variant="outline" aria-expanded={open===r.week_id} onClick={()=>open===r.week_id?setOpen(''):void show(r.week_id)}>{open===r.week_id?'Zavřít týden':'Otevřít týden'}</Button></article>)}</div>
    </>}
    {(selected.size>0||lastChecked.length>0)&&<div className="practice-sticky-actions practice-check-toolbar"><p><strong>Vybráno: {selected.size}</strong>{lastChecked.length>0&&<><br/>Poslední akce: {lastChecked.length} zkontrolovaných</>}</p>{selected.size>0&&<Button className="practice-button" disabled={checkBusy} onClick={()=>setConfirmChecks(true)}><CheckCheck/>Označit vybrané jako zkontrolované ({selected.size})</Button>}{lastChecked.length>0&&selected.size===0&&<Button className="practice-button-outline" variant="outline" disabled={checkBusy} onClick={()=>void runChecks(lastChecked,false)}><Undo2/>Vrátit zpět</Button>}</div>}
    {open&&<div className="space-y-4 rounded-[14px] border border-border p-4"><h3 className="font-heading text-lg font-bold">Denní zápisy</h3>{entries.map(e=><article key={e.id} className={`practice-day-row${e.absent?" practice-day-row--absent":""}`}><div className="practice-day-head"><span className="flex flex-wrap items-center gap-2">{weekDate(e.work_date)}{e.absent&&<PracticePill tone="back">Nepřítomen</PracticePill>}</span><span>{e.absent?'Žák nebyl na praxi · 0 h':`${e.time_from.slice(0,5)} – ${e.time_to.slice(0,5)} · ${e.hours.toLocaleString('cs-CZ')} h`}</span></div><p className="practice-entry-text">{e.absent?(e.description||'Bez uvedeného důvodu.'):e.description}</p>{(edits.get(e.id)??[]).map((x,i)=><p key={i} className="text-sm text-muted-foreground"><PracticePill tone="wait">Upraveno pracovištěm</PracticePill> {employerEditText(x)}</p>)}{!e.absent&&<PracticeAttachments entryId={e.id}/>}</article>)}{openRow&&['submitted','confirmed'].includes(openRow.week_status)&&<PracticeReturnWeekButton weekId={open} onReturned={async()=>{setOpen('');await load();}}/>}<PracticeWeekReviews weekId={open} editable={!!openRow&&['submitted','confirmed'].includes(openRow.week_status)} invalidBefore={invalidBefore} portalReview={openRow?.reviewed?{grade:openRow.grade,not_graded:openRow.not_graded}:null} onChanged={()=>void load()}/></div>}
    <Dialog open={confirmChecks} onOpenChange={value=>{if(!checkBusy)setConfirmChecks(value);}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Označit {selected.size} týdnů jako zkontrolované?</DialogTitle><DialogDescription>Známka ani text pracoviště se nezmění. Nehodnocené týdny se vyřadí.</DialogDescription></DialogHeader><ul className="space-y-2 text-sm">{selectedRows.map(row=><li key={row.week_id}><strong>{names[row.student_id]??'Žák'}</strong> · {weekRange(row.week_start)} · {gradeLabel(row)}</li>)}</ul><DialogFooter><Button variant="outline" disabled={checkBusy} onClick={()=>setConfirmChecks(false)}>Zrušit</Button><Button disabled={checkBusy} onClick={()=>void runChecks([...selected],true)}>{checkBusy?'Ukládám…':`Zkontrolováno (${selected.size})`}</Button></DialogFooter></DialogContent></Dialog>
  </section>;
}
