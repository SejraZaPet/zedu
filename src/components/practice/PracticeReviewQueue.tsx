import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { RefreshCw } from 'lucide-react';
import { practiceFieldLabel } from '@/lib/practice-permissions';
import { PracticeWeekReviews } from './PracticeWeekReviews';
import PracticeAttachments from './PracticeAttachments';
import type { Tables } from '@/integrations/supabase/types';
import { compareStudents } from '@/lib/student-name';
import { loadPracticeReviewQueue, type PracticeQueueRow } from '@/lib/practice-data';
import { loadPracticeRoster, practiceRosterNameMap, type NamedPracticeRosterRow } from '@/lib/practice-student-names';
import { PracticePill, PracticeStat, type PracticeTone } from './PracticeVisual';
import { filterPracticeQueue, practiceQueueState, PRACTICE_QUEUE_STATE_LABELS, type PracticeQueueFilter } from '@/lib/practice-review-queue';
import { practiceGradeLabel } from '@/lib/practice-reviews';

const weekDate = (value:string) => new Date(`${value}T12:00Z`).toLocaleDateString('cs-CZ');
const weekRange = (value:string) => {
  const end = new Date(`${value}T12:00Z`);
  end.setUTCDate(end.getUTCDate() + 4);
  return `Týden ${weekDate(value)} – ${weekDate(end.toISOString().slice(0,10))}`;
};
const overdueText = (count:number) => `⚠ ${count} ${count === 1 ? 'týden' : count < 5 ? 'týdny' : 'týdnů'} čeká déle než 7 dnů`;
const stateTone = (row:PracticeQueueRow):PracticeTone => {const state=practiceQueueState(row);return state==='returned'?'back':state==='waiting'?'wait':'ok';};

export default function PracticeReviewQueue({ classes, fields }:{ classes:{id:string;name:string}[]; fields:Record<string,string[]> }) {
  const [rows,setRows] = useState<PracticeQueueRow[]>([]);
  const [entries,setEntries] = useState<Tables<'practice_diary_entries'>[]>([]);
  const [students,setStudents] = useState<NamedPracticeRosterRow[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [classId,setClassId] = useState('all');
  const [field,setField] = useState('all');
  const [status,setStatus] = useState<PracticeQueueFilter>('pending');
  const [open,setOpen] = useState('');
  const load = useCallback(async()=>{
    setLoading(true); setError('');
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
    setOpen(id); setEntries([]);
    const r = await supabase.from('practice_diary_entries').select('*').eq('week_id',id).order('work_date').order('time_from');
    if(r.error) setError('Denní zápisy se nepodařilo načíst.'); else setEntries(r.data??[]);
  };
  const names = practiceRosterNameMap(students);
  const studentFor = (id:string) => students.find(s=>s.student_id===id)??{student_id:id};
  const visible = rows.filter(r=>(classId==='all'||r.class_id===classId)&&(field==='all'||fields[r.class_id]?.includes(field)));
  const filtered = filterPracticeQueue(visible,status).sort((a,b)=>compareStudents(studentFor(a.student_id),studentFor(b.student_id))||a.week_start.localeCompare(b.week_start)||a.week_id.localeCompare(b.week_id));
  const overdue = rows.filter(r=>r.overdue).length;
  const stateLabel = (row:PracticeQueueRow) => PRACTICE_QUEUE_STATE_LABELS[practiceQueueState(row)];
  const gradeLabel = (row:PracticeQueueRow) => row.reviewed?practiceGradeLabel(row):'Bez hodnocení';
  const details = (row:PracticeQueueRow) => `${Number(row.hours).toLocaleString('cs-CZ')} h · ${row.day_count} ${row.day_count===1?'odpracovaný den':row.day_count>=2&&row.day_count<=4?'odpracované dny':'odpracovaných dnů'}`;

  return <section className="practice-card space-y-5" aria-label="Kontrola deníků">
    <div className="practice-toolbar"><div><p className="practice-eyebrow">Kontrola praxe</p><h2 className="practice-section-title">Týdny žáků</h2></div><div className="practice-actions">{overdue>0&&<PracticePill tone="back" className="practice-overdue-pill">{overdueText(overdue)}</PracticePill>}<Button className="practice-button-outline" variant="outline" disabled={loading} onClick={()=>void load()}><RefreshCw/>Obnovit kontrolu</Button></div></div>
    <div className="practice-stats"><PracticeStat label="Čeká na hodnocení" tone="wait" value={rows.filter(r=>practiceQueueState(r)==='waiting').length}/><PracticeStat label="Hodnoceno, nezkontrolováno" value={rows.filter(r=>practiceQueueState(r)==='rated').length}/><PracticeStat label="Zkontrolováno" tone="ok" value={rows.filter(r=>practiceQueueState(r)==='checked').length}/><PracticeStat label="Vráceno" tone="back" value={rows.filter(r=>practiceQueueState(r)==='returned').length}/></div>
    <div className="grid gap-3 sm:grid-cols-3"><SearchableSelect label="Třída ke kontrole" value={classId} onValueChange={setClassId} options={[{value:'all',label:'Všechny dostupné třídy'},...classes.map(c=>({value:c.id,label:c.name}))]}/><SearchableSelect label="Obor ke kontrole" value={field} onValueChange={setField} options={[{value:'all',label:'Všechny obory'},...[...new Set(Object.values(fields).flat())].map(f=>({value:f,label:practiceFieldLabel(f)}))]}/><SearchableSelect label="Stav kontroly" value={status} onValueChange={value=>setStatus(value as PracticeQueueFilter)} options={[{value:'all',label:'Vše'},{value:'pending',label:'Čeká na hodnocení'},{value:'reviewed',label:'Hodnoceno, nezkontrolováno'},{value:'checked',label:'Zkontrolováno'}]}/></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}
    {loading?<p role="status">Načítám týdny ke kontrole…</p>:!filtered.length?<p className="text-muted-foreground">V posledních 90 dnech nejsou týdny odpovídající výběru.</p>:<>
      <div className="practice-table-wrap practice-review-table"><table className="w-full min-w-[980px] text-left"><thead><tr><th className="px-3">Žák</th><th className="px-3">Třída</th><th className="px-3">Týden</th><th className="px-3">Hodiny</th><th className="px-3">Dny</th><th className="px-3">Známka</th><th className="px-3">Stav</th><th className="px-3">Kontrola</th></tr></thead><tbody>{filtered.map(r=><tr key={r.week_id}><td className="px-3 font-bold">{names[r.student_id]??'Žák'}</td><td className="px-3">{classes.find(c=>c.id===r.class_id)?.name}</td><td className="px-3">{weekRange(r.week_start)}</td><td className="px-3">{Number(r.hours).toLocaleString('cs-CZ')} h</td><td className="px-3">{r.day_count}</td><td className="px-3 font-bold">{gradeLabel(r)}</td><td className="px-3"><PracticePill tone={stateTone(r)}>{stateLabel(r)}</PracticePill></td><td className="px-3"><Button className="practice-button-outline" size="sm" variant="outline" onClick={()=>void show(r.week_id)}>{open===r.week_id?'Obnovit týden':'Otevřít týden'}</Button></td></tr>)}</tbody></table></div>
      <div className="practice-week-review-cards">{filtered.map(r=><article key={r.week_id} className="practice-week-review-card"><div className="practice-toolbar"><strong>{names[r.student_id]??'Žák'}</strong><PracticePill tone={stateTone(r)}>{stateLabel(r)}</PracticePill></div><p className="text-muted-foreground">{classes.find(c=>c.id===r.class_id)?.name} · {weekRange(r.week_start)}</p><p><strong>{gradeLabel(r)}</strong> · {details(r)}</p><Button className="practice-button-outline min-h-11 w-full" variant="outline" onClick={()=>void show(r.week_id)}>{open===r.week_id?'Obnovit týden':'Otevřít týden'}</Button></article>)}</div>
    </>}
    {open&&<div className="space-y-4 rounded-[14px] border border-border p-4"><h3 className="font-heading text-lg font-bold">Denní zápisy</h3>{entries.map(e=><article key={e.id} className="practice-day-row"><div className="practice-day-head"><span>{weekDate(e.work_date)}</span><span>{e.absent?'Žák nebyl na praxi · 0 h':`${e.time_from.slice(0,5)} – ${e.time_to.slice(0,5)} · ${e.hours.toLocaleString('cs-CZ')} h`}</span></div><p className="practice-entry-text">{e.absent?(e.description||'Bez uvedeného důvodu.'):e.description}</p>{!e.absent&&<PracticeAttachments entryId={e.id}/>}</article>)}<PracticeWeekReviews weekId={open} editable onChanged={()=>void load()}/></div>}
  </section>;
}
