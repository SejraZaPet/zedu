import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Save, Loader2 } from "lucide-react";
import { dateRangeValid, periodActive, practiceToday } from "@/lib/practice-permissions";
import { practiceError, practicePeriodSaveError, savePracticePeriod, type PracticePeriodRow } from "@/lib/practice-data";
import PracticeHelp, { PRACTICE_HELP } from "./PracticeHelp";

export default function PracticePeriods({ classId, schoolId, periods, editable, onChanged }: { classId: string; schoolId: string; periods: PracticePeriodRow[]; editable: boolean; onChanged: () => Promise<unknown> }) {
  const { user } = useAuth();
  const [from, setFrom] = useState(practiceToday);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const add = async () => {
    if (!editable) return;
    if (!user) { setError("Období nebylo uloženo. Přihlaste se znovu a opakujte uložení."); return; }
    setBusy(true); setError(null); setSaved(false);
    try {
      await savePracticePeriod({ class_id: classId, school_id: schoolId, valid_from: from, valid_to: to || null, note: note.trim() || null, created_by: user.id });
      setSaved(true); toast.success("Období praxe bylo uloženo.");
      setNote(""); await onChanged();
    } catch (e) { const message = practiceError(e); setError(message); toast.error(message); } finally { setBusy(false); }
  };
  return <div className="space-y-4">
    <div className="flex items-center gap-1"><h3 className="font-heading text-base">Období praxe</h3><PracticeHelp label="Období praxe">{PRACTICE_HELP.period}</PracticeHelp></div>
    {saved && <p role="status" className="text-sm text-muted-foreground">Období praxe bylo uloženo.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!periods.length && <p className="text-sm text-muted-foreground">Žádné období praxe.</p>}
    <div className="space-y-3">{periods.map(p => <PeriodRow key={p.id} row={p} editable={editable} onChanged={onChanged} />)}</div>
    {editable && <div className="space-y-3 border-t border-border pt-4">
      <div className="grid gap-3 sm:grid-cols-2"><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor={`period-from-${classId}`}>Začátek praxe</Label><PracticeHelp label="Začátek praxe">{PRACTICE_HELP.from}</PracticeHelp></div><Input id={`period-from-${classId}`} type="date" value={from} onChange={e => setFrom(e.target.value)} disabled={busy} /></div><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor={`period-to-${classId}`}>Konec praxe (nepovinné)</Label><PracticeHelp label="Konec praxe">{PRACTICE_HELP.to}</PracticeHelp></div><Input id={`period-to-${classId}`} type="date" value={to} min={from} onChange={e => setTo(e.target.value)} disabled={busy} /></div></div>
      <div><div className="flex items-center gap-1"><Label htmlFor={`period-note-${classId}`}>Poznámka</Label><PracticeHelp label="Poznámka">{PRACTICE_HELP.note}</PracticeHelp></div><Input id={`period-note-${classId}`} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} disabled={busy} /></div>
      <Button type="button" size="sm" disabled={busy} onClick={() => void add()}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Přidat období</Button>
    </div>}
  </div>;
}
function PeriodRow({ row, editable, onChanged }: { row: PracticePeriodRow; editable: boolean; onChanged: () => Promise<unknown> }) {
  const [to, setTo] = useState(row.valid_to ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (!dateRangeValid(row.valid_from, to || null)) throw new Error("Konec nesmí předcházet začátku praxe.");
      let query = supabase.from("class_practice_periods").update({ valid_to: to || null }).eq("id", row.id).eq("school_id", row.school_id).eq("valid_from", row.valid_from);
      query = row.valid_to ? query.eq("valid_to", row.valid_to) : query.is("valid_to", null);
      const result = await query.select("id,class_id,school_id,valid_to");
      if (result.error) throw new Error(practicePeriodSaveError(result.error));
      if (result.data?.length !== 1 || result.data[0].valid_to !== (to || null)) throw new Error("Uložení selhalo nebo se období mezitím změnilo. Obnovte přehled.");
      toast.success("Konec období praxe byl uložen.");
      await onChanged();
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
  const day = practiceToday();
  return <div className="border-b border-border pb-3 text-sm">
    <div className="flex flex-wrap items-center gap-2"><span>{row.valid_from} – {row.valid_to ?? "bez konce"}</span><Badge variant="outline">{periodActive(row, day) ? "Aktivní" : row.valid_from > day ? "Naplánováno" : "Ukončeno"}</Badge></div>
    {row.note && <p className="mt-1 break-words text-muted-foreground">{row.note}</p>}
    {editable && <div className="mt-2 flex flex-wrap items-end gap-2"><div><Label htmlFor={`end-${row.id}`}>Konec období</Label><Input id={`end-${row.id}`} type="date" value={to} min={row.valid_from} onChange={e => setTo(e.target.value)} disabled={busy} /></div><Button variant="outline" size="sm" disabled={busy || to === (row.valid_to ?? "")} onClick={() => void save()}><Save className="mr-1 h-4 w-4" />Uložit konec</Button></div>}
    {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
  </div>;
}