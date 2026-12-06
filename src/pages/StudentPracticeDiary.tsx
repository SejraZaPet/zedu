import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { ArrowLeft, RefreshCw, Save, Pencil, Send, Lock } from "lucide-react";
import { practiceToday } from "@/lib/practice-permissions";
import { isoWeekStart } from "@/lib/practice-rotations";
import { diaryHours, diaryOverlap, diaryDayHours, minorHoursWarning, diaryEditable, DIARY_STATUS } from "@/lib/practice-diary";
import { latestPracticeReview, reviewOverdue, type PracticeReview } from "@/lib/practice-reviews";
import { PracticeWeekReviews } from "@/components/practice/PracticeWeekReviews";
import PracticeAttachments from "@/components/practice/PracticeAttachments";
import { PracticePill, PracticeStat, type PracticeTone } from "@/components/practice/PracticeVisual";

type Week = Tables<"practice_diary_weeks">;
type Entry = Tables<"practice_diary_entries">;
type Placement = Tables<"practice_placements">;
const dayLabel = (value:string) => new Date(`${value}T12:00Z`).toLocaleDateString("cs-CZ");
const endLabel = (value:string) => { const date = new Date(`${value}T12:00Z`); date.setUTCDate(date.getUTCDate()+4); return date.toLocaleDateString("cs-CZ"); };

export default function StudentPracticeDiary() {
  const { user } = useAuth();
  const [classes,setClasses] = useState<{class_id:string;school_id:string;class_name:string}[]>([]);
  const [chosen,setChosen] = useState("");
  const [weeks,setWeeks] = useState<Week[]>([]);
  const [entries,setEntries] = useState<Entry[]>([]);
  const [placements,setPlacements] = useState<Placement[]>([]);
  const [reviews,setReviews] = useState<PracticeReview[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [date,setDate] = useState(practiceToday);
  const [from,setFrom] = useState("07:00");
  const [to,setTo] = useState("15:00");
  const [description,setDescription] = useState("");
  const [minor,setMinor] = useState(false);
  const [edit,setEdit] = useState<Entry|null>(null);
  const [confirm,setConfirm] = useState<Week|null>(null);
  const load = useCallback(async()=>{
    if(!user) return;
    setLoading(true); setError("");
    try {
      const c = await supabase.rpc("my_practice_diary_classes");
      if(c.error) throw new Error("Praxi se nepodařilo načíst. Zkus to znovu.");
      setClasses(c.data??[]);
      const r = await Promise.all([
        supabase.from("practice_diary_weeks").select("*").eq("student_id",user.id).order("week_start",{ascending:false}),
        supabase.from("practice_diary_entries").select("*").eq("student_id",user.id).order("work_date",{ascending:false}).order("time_from"),
        supabase.from("practice_placements").select("*").eq("student_id",user.id).is("ended_at",null),
      ]);
      if(r.some(v=>v.error)) throw new Error("Zápisy deníku se nepodařilo načíst. Obnov přehled.");
      setWeeks(r[0].data??[]); setEntries(r[1].data??[]); setPlacements(r[2].data??[]);
      const ids = (r[0].data??[]).map(w=>w.id);
      const rr = ids.length ? await supabase.from("practice_week_reviews").select("*").in("week_id",ids) : {data:[],error:null};
      if(rr.error) throw new Error("Hodnocení se nepodařilo načíst. Zkus to znovu.");
      setReviews(rr.data??[]);
    } catch(e) { setError(e instanceof Error?e.message:"Načtení selhalo."); }
    finally { setLoading(false); }
  },[user]);
  useEffect(()=>{void load();},[load]);
  const selected = classes.find(c=>c.class_id===chosen)??classes[0];
  const currentWeek = weeks.find(w=>w.week_start===isoWeekStart(date));
  const currentEntries = currentWeek ? entries.filter(e=>e.week_id===currentWeek.id) : [];
  const locked = currentWeek&&!diaryEditable(currentWeek.status);
  let hours = 0, total = 0;
  try { hours=diaryHours(from,to); total=locked?entries.filter(e=>e.work_date===date).reduce((s,e)=>s+e.hours,0):diaryDayHours({id:edit?.id,work_date:date,time_from:from,time_to:to},entries); } catch { hours=0; total=0; }
  const mutate = async(action:()=>Promise<void>,success:string)=>{
    setBusy(true); setError(""); setNotice("");
    try { await action(); await load(); setNotice(success); }
    catch(e) { setError(e instanceof Error?e.message:"Uložení selhalo. Zkus to znovu."); }
    finally { setBusy(false); }
  };
  const save = ()=>mutate(async()=>{
    if(!user||!selected) throw new Error("Nemáš aktivní praxi.");
    diaryHours(from,to);
    if(diaryOverlap({id:edit?.id,work_date:date,time_from:from,time_to:to},entries)) throw new Error("Časy zápisů se překrývají.");
    const placement = placements.find(p=>p.class_id===selected.class_id&&p.valid_from<=date&&p.valid_to>=date);
    if(!placement) throw new Error("Na tento den nemáš přiřazené pracoviště. Obrať se na Vedoucího OV.");
    let week = weeks.find(w=>w.week_start===isoWeekStart(date));
    if(week&&(week.class_id!==selected.class_id||week.placement_id!==placement.id)) throw new Error("Týden už je přiřazen jinému pracovišti. Obrať se na Vedoucího OV.");
    if(!week) {
      const id=crypto.randomUUID();
      const inserted=await supabase.from("practice_diary_weeks").insert({id,school_id:selected.school_id,class_id:selected.class_id,student_id:user.id,placement_id:placement.id,week_start:isoWeekStart(date)});
      if(inserted.error) throw new Error(inserted.error.message);
      const r=await supabase.from("practice_diary_weeks").select("*").eq("id",id).eq("student_id",user.id).single();
      if(r.error||!r.data) throw new Error("Týden byl uložen, ale nepodařilo se ho načíst. Obnov přehled.");
      week=r.data; const created=r.data; setWeeks(prev=>[created,...prev]);
    }
    if(!diaryEditable(week.status)) throw new Error("Týden už je zamčený.");
    const values={work_date:date,time_from:from,time_to:to,description:description.trim(),minor_declared:minor};
    const r=edit?await supabase.from("practice_diary_entries").update(values).eq("id",edit.id).eq("student_id",user.id).select("id"):await supabase.from("practice_diary_entries").insert({...values,week_id:week.id,student_id:user.id}).select("id");
    if(r.error||r.data?.length!==1) throw new Error(r.error?.message??"Zápis se nepodařilo uložit.");
    setEdit(null); setDescription("");
  },"Zápis byl uložen.");
  const submit = (week:Week)=>mutate(async()=>{
    if(!user) return;
    const r=await supabase.from("practice_diary_weeks").update({status:"submitted"}).eq("id",week.id).eq("student_id",user.id).eq("status","draft").select("id");
    if(r.error||r.data?.length!==1) throw new Error(r.error?.message??"Týden se mezitím změnil. Obnov přehled.");
    setConfirm(null); setEdit(null);
  },"Týden byl odeslán a zamčen.");
  const studentName = [user?.user_metadata?.first_name,user?.user_metadata?.last_name].filter(Boolean).join(" ");
  const confirmed = weeks.filter(w=>w.status==="confirmed"||!!latestPracticeReview(reviews,w.id)).length;
  const waiting = weeks.filter(w=>w.status==="submitted"&&!latestPracticeReview(reviews,w.id)).length;
  const returned = weeks.filter(w=>w.status==="returned").length;
  const allHours = entries.reduce((sum,e)=>sum+e.hours,0);
  const weekStatus = (week:Week) => {
    if(latestPracticeReview(reviews,week.id)||week.status==="confirmed") return {label:"Potvrzeno pracovištěm",tone:"ok" as PracticeTone};
    if(week.status==="returned") return {label:"Vráceno k doplnění",tone:"back" as PracticeTone};
    if(week.status==="submitted") return {label:"Čeká na potvrzení",tone:"wait" as PracticeTone};
    return {label:DIARY_STATUS[week.status as keyof typeof DIARY_STATUS]??"Rozepsáno",tone:"off" as PracticeTone};
  };
  return <div className="practice-visual flex min-h-screen flex-col bg-background"><SiteHeader/>
    <main className="container mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-28">
      <div className="practice-toolbar mb-5"><Button variant="ghost" asChild><Link to="/student"><ArrowLeft/>Můj přehled</Link></Button><Button className="practice-button-outline" variant="outline" disabled={busy||loading} onClick={()=>void load()}><RefreshCw/>Obnovit</Button></div>
      <header className="practice-hero mb-5"><p className="practice-eyebrow">Můj deník praxe</p><h1 className="practice-title">{studentName||"Deník praxe"}</h1><p className="mt-2 text-muted-foreground">{selected?.class_name??"Moje praxe"}{placements.length?` · ${placements.length===1?"aktivní pracoviště":"aktivní pracoviště"}`:""}</p><div className="mt-3 flex flex-wrap gap-2"><PracticePill tone="off">{weeks.length} {weeks.length===1?"týden":weeks.length<5?"týdny":"týdnů"}</PracticePill><PracticePill tone="off">{allHours.toLocaleString("cs-CZ")} h celkem</PracticePill></div></header>
      {error&&<p role="alert" className="mb-4 text-destructive">{error}</p>}{notice&&<p role="status" className="mb-4 text-sm text-muted-foreground">{notice}</p>}
      {loading?<p role="status">Načítám deník praxe…</p>:<>
        <div className="practice-stats mb-5 sm:grid-cols-5"><PracticeStat label="Týdny praxe" value={weeks.length}/><PracticeStat label="Potvrzeno" tone="ok" value={confirmed}/><PracticeStat label="Čeká" tone="wait" value={waiting}/><PracticeStat label="Vráceno" tone="back" value={returned}/><PracticeStat label="Hodiny celkem" value={allHours.toLocaleString("cs-CZ")}/></div>
        <section className="practice-card mb-5"><p className="practice-eyebrow">Rozvrh praxe</p><h2 className="practice-section-title">{selected?.class_name??"Moje pracoviště"}</h2><p className="mt-2 text-muted-foreground">{placements.length?"Pracoviště máš přiřazené. Denní čas vyplň podle skutečné praxe.":"Aktuálně nemáš aktivní přiřazení na pracoviště."}</p></section>
        {!classes.length?<p className="practice-card text-muted-foreground">Teď nemáš aktivní praxi. Dřívější dostupné zápisy najdeš níže.</p>:<section className="practice-card mb-8 space-y-4">
          <div><p className="practice-eyebrow">Aktivní zápis</p><h2 className="practice-section-title">Den praxe</h2></div>
          <SearchableSelect label="Třída praxe" value={selected?.class_id??""} onValueChange={v=>{setChosen(v);setEdit(null);}} options={classes.map(c=>({value:c.class_id,label:c.class_name}))}/>
          <div className="grid gap-4 sm:grid-cols-3"><div><Label htmlFor="diary-date">Den praxe</Label><Input id="diary-date" type="date" value={date} onChange={e=>{if(e.target.value){setDate(e.target.value);setEdit(null);}}} disabled={busy}/></div><div><Label htmlFor="diary-from">Od</Label><Input className="min-h-12" id="diary-from" type="time" value={from} onChange={e=>setFrom(e.target.value)} disabled={busy||!!locked}/></div><div><Label htmlFor="diary-to">Do</Label><Input className="min-h-12" id="diary-to" type="time" value={to} onChange={e=>setTo(e.target.value)} disabled={busy||!!locked}/></div></div>
          <p className="text-sm"><strong>{hours.toLocaleString("cs-CZ")} h</strong> · celkem v tomto dni {total.toLocaleString("cs-CZ")} h</p>
          <Label className="flex min-h-11 items-center gap-2"><Checkbox checked={minor} onCheckedChange={v=>setMinor(v===true)} disabled={busy||!!locked}/>Je mi méně než 18 let</Label>
          {minorHoursWarning(minor,total)&&<p role="alert" className="text-sm text-destructive">V tomto dni přesahuješ 8 hodin. Ověř rozsah s Vedoucím OV; jde o orientační upozornění.</p>}
          <div><Label htmlFor="diary-description">Co jsi dnes dělal(a)?</Label><Textarea id="diary-description" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Napiš pár vět…" maxLength={10000} disabled={busy||!!locked} rows={5}/></div>
          <p className="text-sm text-muted-foreground">Fotky a další přílohy přidáš k uloženému dni v týdenním přehledu.</p>
          {locked&&<p className="flex items-center gap-2 text-muted-foreground"><Lock className="h-4 w-4"/>Tento týden je zamčený.</p>}
          <div className="practice-sticky-actions"><Button className="practice-button-outline" variant="outline" disabled={busy||hours<=0||!!locked} onClick={()=>void save()}><Save/>{edit?"Uložit změnu":"Uložit rozpracované"}</Button>{currentWeek&&diaryEditable(currentWeek.status)&&<Button className="practice-button" disabled={busy||!currentEntries.length} onClick={()=>setConfirm(currentWeek)}><Send/>Odeslat týden pracovišti</Button>}{edit&&<Button variant="ghost" onClick={()=>{setEdit(null);setDescription("");}}>Zrušit úpravu</Button>}</div>
        </section>}
        <section className="space-y-5"><div><p className="practice-eyebrow">Moje praxe</p><h2 className="practice-section-title">Týdny praxe</h2></div>
          {weeks.length>0&&<nav className="practice-class-scroll" aria-label="Vybrat týden">{weeks.map((w,index)=><Button key={w.id} variant="ghost" className="practice-class-chip" aria-pressed={w.id===currentWeek?.id} onClick={()=>{setDate(w.week_start);setEdit(null);}}>Týden {weeks.length-index} · {dayLabel(w.week_start)}</Button>)}</nav>}
          {weeks.some(w=>w.status==="submitted"&&reviewOverdue(w.submitted_at,!!latestPracticeReview(reviews,w.id)))&&<p role="status" className="text-sm text-muted-foreground">Některé týdny čekají na hodnocení déle než 7 dnů. Obrať se na Vedoucího OV.</p>}
          {!weeks.length&&<p className="practice-card text-muted-foreground">Zatím žádné zápisy praxe.</p>}
          {weeks.map((w,index)=>{
            const rows=entries.filter(e=>e.week_id===w.id); const status=weekStatus(w); const days=new Set(rows.map(e=>e.work_date)).size;
            return <article key={w.id} className={`practice-week space-y-4 ${w.id===currentWeek?.id?"practice-week--active":""}`}><div className="practice-toolbar"><div><h3 className="font-heading text-xl font-bold">Týden {weeks.length-index} · {dayLabel(w.week_start)} – {endLabel(w.week_start)}</h3><p className="text-sm text-muted-foreground">{rows.reduce((s,e)=>s+e.hours,0).toLocaleString("cs-CZ")} h · {days} {days===1?"den":days<5?"dny":"dnů"}</p></div><PracticePill tone={status.tone}>{status.label}{w.status==="draft"?` · ${days} z 5 dnů`:""}</PracticePill></div>
              {rows.map(e=><div key={e.id} className="practice-day-row"><div className="practice-day-head"><span>{dayLabel(e.work_date)}</span><span>{e.time_from.slice(0,5)} – {e.time_to.slice(0,5)} · {e.hours.toLocaleString("cs-CZ")} h</span></div><p className="practice-entry-text">{e.description}</p><PracticeAttachments entryId={e.id} editable={diaryEditable(w.status)}/>{diaryEditable(w.status)&&<Button className="mt-3" size="sm" variant="ghost" disabled={busy} onClick={()=>{setEdit(e);setChosen(w.class_id);setDate(e.work_date);setFrom(e.time_from.slice(0,5));setTo(e.time_to.slice(0,5));setDescription(e.description);setMinor(e.minor_declared);window.scrollTo({top:0,behavior:"auto"});}}><Pencil/>Upravit den</Button>}</div>)}
              {!diaryEditable(w.status)&&<div className="practice-confirmation"><PracticeWeekReviews weekId={w.id}/></div>}
              {diaryEditable(w.status)&&<Button className="practice-button-outline" variant="outline" disabled={busy||!rows.length} onClick={()=>setConfirm(w)}><Send/>Odeslat týden pracovišti</Button>}
            </article>;
          })}
        </section>
      </>}
      <AlertDialog open={!!confirm} onOpenChange={v=>{if(!v&&!busy)setConfirm(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Odeslat a zamknout týden?</AlertDialogTitle><AlertDialogDescription>Po odeslání už zápisy nezměníš. Potvrzení provozovnou zatím není dostupné.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Zrušit</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();if(confirm)void submit(confirm);}}>Odeslat týden</AlertDialogAction></AlertDialogFooter>{error&&<p role="alert" className="text-destructive">{error}</p>}</AlertDialogContent></AlertDialog>
    </main><SiteFooter/>
  </div>;
}
