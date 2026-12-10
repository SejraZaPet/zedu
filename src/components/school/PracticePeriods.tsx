import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Save, Loader2, ChevronDown } from "lucide-react";
import { dateRangeValid, periodActive, practiceToday } from "@/lib/practice-permissions";
import { practiceError, practicePeriodSaveError, savePracticePeriod, type PracticePeriodRow } from "@/lib/practice-data";
import PracticeHelp, { PRACTICE_HELP } from "./PracticeHelp";
import { PracticePill } from "@/components/practice/PracticeVisual";
import { diaryHours } from "@/lib/practice-diary";
import { czDate } from "@/lib/practice-date-format";

export default function PracticePeriods({ classId, schoolId, periods, editable, onChanged, teacherLayout = false }: { classId: string; schoolId: string; periods: PracticePeriodRow[]; editable: boolean; onChanged: () => Promise<unknown>; teacherLayout?: boolean }) {
  const { user } = useAuth();
  const [from, setFrom] = useState(practiceToday);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const add = async () => {
    if (!editable) return;
    if (!user) { setError("Období nebylo uloženo. Přihlaste se znovu a opakujte uložení."); return; }
    setBusy(true); setError(null); setSaved(false);
    try {
      await savePracticePeriod({ class_id: classId, school_id: schoolId, valid_from: from, valid_to: to || null, note: note.trim() || null, created_by: user.id });
      setSaved(true); toast.success("Období praxe bylo uloženo.");
      setNote(""); setFrom(practiceToday()); setTo(""); if (teacherLayout) setAddOpen(false); await onChanged();
    } catch (e) { const message = practiceError(e); setError(message); toast.error(message); } finally { setBusy(false); }
  };
  const form = <div className="space-y-3 border-t border-border pt-4">
    <div className="grid gap-3 sm:grid-cols-2"><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor={`period-from-${classId}`}>Začátek praxe</Label><PracticeHelp label="Začátek praxe">{PRACTICE_HELP.from}</PracticeHelp></div><Input id={`period-from-${classId}`} type="date" value={from} onChange={e => setFrom(e.target.value)} disabled={busy} /></div><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor={`period-to-${classId}`}>Konec praxe (nepovinné)</Label><PracticeHelp label="Konec praxe">{PRACTICE_HELP.to}</PracticeHelp></div><Input id={`period-to-${classId}`} type="date" value={to} min={from} onChange={e => setTo(e.target.value)} disabled={busy} /></div></div>
    <div><div className="flex items-center gap-1"><Label htmlFor={`period-note-${classId}`}>Poznámka</Label><PracticeHelp label="Poznámka">{PRACTICE_HELP.note}</PracticeHelp></div><Input id={`period-note-${classId}`} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} disabled={busy} /></div>
    <Button type="button" size="sm" disabled={busy} onClick={() => void add()}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Přidat období</Button>
  </div>;
  return <section className={teacherLayout ? "practice-card space-y-4" : "space-y-4"}>
    <div className="practice-settings-heading">{teacherLayout && <span className="practice-settings-number">1</span>}<h3 className="font-heading text-base">Období praxe</h3><PracticeHelp label="Období praxe">{PRACTICE_HELP.period}</PracticeHelp></div>
    {saved && <p role="status" className="text-sm text-muted-foreground">Období praxe bylo uloženo.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!periods.length && <p className="text-sm text-muted-foreground">Žádné období praxe.</p>}
    <div className="space-y-3">{periods.map(p => <PeriodRow key={p.id} row={p} editable={editable} onChanged={onChanged} collapsibleControls={teacherLayout} />)}</div>
    {editable && teacherLayout && <Button type="button" className="practice-button-outline w-full sm:w-auto" variant="outline" aria-expanded={addOpen} onClick={() => setAddOpen(open => !open)}><Plus className="mr-2 h-4 w-4" />{addOpen ? "Zavřít formulář" : "Přidat další období"}<ChevronDown className={`ml-2 h-4 w-4 transition-transform ${addOpen ? "rotate-180" : ""}`} /></Button>}
    {editable && (!teacherLayout || addOpen) && form}
  </section>;
}

function PeriodRow({ row, editable, onChanged, collapsibleControls }: { row: PracticePeriodRow; editable: boolean; onChanged: () => Promise<unknown>; collapsibleControls: boolean }) {
  const [to, setTo] = useState(row.valid_to ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [startTime, setStartTime] = useState(row.default_start_time?.slice(0, 5) ?? "");
  const [endTime, setEndTime] = useState(row.default_end_time?.slice(0, 5) ?? "");
  const timesValid = (!startTime && !endTime) || (!!startTime && !!endTime && endTime > startTime);
  const timesChanged = startTime !== (row.default_start_time?.slice(0, 5) ?? "") || endTime !== (row.default_end_time?.slice(0, 5) ?? "");
  const saveTimes = async () => {
    setBusy(true); setError(null);
    try {
      if (!timesValid) throw new Error("Vyplňte oba časy; konec musí být po začátku.");
      const result = await supabase.from("class_practice_periods").update({ default_start_time: startTime || null, default_end_time: endTime || null }).eq("id", row.id).eq("school_id", row.school_id).select("id");
      if (result.error || result.data?.length !== 1) throw new Error("Výchozí čas se nepodařilo uložit. Obnovte přehled.");
      toast.success("Výchozí čas praxe byl uložen.");
      await onChanged();
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
  const timeHours = timesValid && startTime && endTime ? diaryHours(startTime, endTime, false) : null;
  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (!dateRangeValid(row.valid_from, to || null)) throw new Error("Konec nesmí předcházet začátku praxe.");
      let query = supabase.from("class_practice_periods").update({ valid_to: to || null }).eq("id", row.id).eq("school_id", row.school_id).eq("valid_from", row.valid_from);
      query = row.valid_to ? query.eq("valid_to", row.valid_to) : query.is("valid_to", null);
      const result = await query.select("id,class_id,school_id,valid_to");
      if (result.error) throw new Error(practicePeriodSaveError(result.error));
      if (result.data?.length !== 1 || result.data[0].valid_to !== (to || null)) throw new Error("Uložení selhalo nebo se období mezitím změnilo. Obnovte přehled.");
      toast.success("Konec období praxe byl uloženo.");
      await onChanged();
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
  const day = practiceToday();
  const active = periodActive(row, day);
  return <div className="practice-setting-row text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{czDate(row.valid_from)} – {czDate(row.valid_to) ?? "bez konce"}</span><PracticePill tone={active ? "ok" : "off"}>{active ? "Aktivní" : row.valid_from > day ? "Naplánováno" : "Ukončeno"}</PracticePill></div>
    {row.note && <p className="mt-1 break-words text-muted-foreground">{row.note}</p>}
    {editable && collapsibleControls && <Button className="practice-button-outline mt-3" variant="outline" size="sm" aria-expanded={editing} onClick={() => setEditing(open => !open)}>{editing ? "Zavřít úpravu" : "Upravit / Ukončit"}</Button>}
    {editable && (!collapsibleControls || editing) && <div className="mt-3 flex flex-wrap items-end gap-2"><div><Label htmlFor={`end-${row.id}`}>Konec období</Label><Input id={`end-${row.id}`} type="date" value={to} min={row.valid_from} onChange={e => setTo(e.target.value)} disabled={busy} /></div><Button variant="outline" size="sm" disabled={busy || to === (row.valid_to ?? "")} onClick={() => void save()}><Save className="mr-1 h-4 w-4" />Uložit konec</Button></div>}
    {(row.default_start_time || row.default_end_time) && <p className="mt-1 text-muted-foreground">Výchozí čas pro žáky: {row.default_start_time?.slice(0, 5)}–{row.default_end_time?.slice(0, 5)}</p>}
    {editable && (!collapsibleControls || editing) && <div className="mt-3 flex flex-wrap items-end gap-2"><div><Label htmlFor={`dstart-${row.id}`}>Výchozí čas od</Label><Input id={`dstart-${row.id}`} type="time" value={startTime} onChange={e => setStartTime(e.target.value)} disabled={busy} /></div><div><Label htmlFor={`dend-${row.id}`}>do</Label><Input id={`dend-${row.id}`} type="time" value={endTime} onChange={e => setEndTime(e.target.value)} disabled={busy} /></div>{timeHours !== null && <span className="pb-2 text-muted-foreground">{timeHours.toLocaleString("cs-CZ")} h</span>}<Button variant="outline" size="sm" disabled={busy || !timesChanged || !timesValid} onClick={() => void saveTimes()}><Save className="mr-1 h-4 w-4" />Uložit výchozí čas</Button><p className="w-full text-xs text-muted-foreground">Předvyplní se žákům jen u dosud prázdných dnů; uložené dny se nemění.</p></div>}
    {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
  </div>;
}
