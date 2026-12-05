import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Save, Loader2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PRACTICE_FIELDS, practiceFieldLabel } from "@/lib/practice-permissions";
import { classFieldDiff, fieldRemovalBlocker, type ClassFieldLinks } from "@/lib/practice-class-fields";

const LINKED_TABLES = ["class_practice_periods", "student_practice_overrides", "practice_rotation_presets", "practice_rotation_exceptions", "practice_placements", "practice_diary_weeks"] as const;

async function loadLinks(classId: string): Promise<ClassFieldLinks> {
  const counts = await Promise.all(LINKED_TABLES.map(t => supabase.from(t).select("id", { count: "exact", head: true }).eq("class_id", classId)));
  if (counts.some(c => c.error)) throw new Error("Navázaná data třídy se nepodařilo ověřit. Zkuste to znovu.");
  const placements = await supabase.from("practice_placements").select("workplace_id").eq("class_id", classId);
  if (placements.error) throw new Error("Přiřazení pracovišť se nepodařilo ověřit.");
  const ids = [...new Set((placements.data ?? []).map(p => p.workplace_id))];
  let fields: string[][] = [];
  if (ids.length) {
    const sites = await supabase.from("practice_workplaces").select("field_keys").in("id", ids);
    if (sites.error || (sites.data ?? []).length !== ids.length) throw new Error("Obory pracovišť se nepodařilo ověřit.");
    fields = (sites.data ?? []).map(s => s.field_keys);
  }
  return { classDataCount: counts.reduce((n, c) => n + (c.count ?? 0), 0), placementWorkplaceFields: fields };
}

export default function PracticeClassFields({ classId, schoolId, actor, current, onChanged }: { classId: string; schoolId: string; actor: string; current: string[]; onChanged: () => Promise<unknown> }) {
  const [selected, setSelected] = useState<string[]>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(false);
  const diff = classFieldDiff(current, selected);
  const dirty = diff.add.length + diff.remove.length > 0;
  const save = async (approved = false) => {
    setError(""); setNotice("");
    if (diff.remove.length && !approved) { setConfirm(true); return; }
    setBusy(true);
    try {
      if (diff.remove.length) {
        const links = await loadLinks(classId);
        const remaining = selected;
        for (const f of diff.remove) {
          const reason = fieldRemovalBlocker(f, remaining, links);
          if (reason) throw new Error(`Obor ${practiceFieldLabel(f)} nelze odebrat: ${reason}`);
        }
      }
      if (diff.add.length) {
        const r = await supabase.from("class_practice_fields").insert(diff.add.map(f => ({ class_id: classId, school_id: schoolId, field_key: f, updated_by: actor }))).select("field_key");
        if (r.error) throw new Error(r.error.code === "23505" ? "Některý obor už u třídy je. Obnovte přehled." : "Obory se nepodařilo uložit. Ověřte oprávnění a zkuste to znovu.");
      }
      if (diff.remove.length) {
        const r = await supabase.from("class_practice_fields").delete().eq("class_id", classId).eq("school_id", schoolId).in("field_key", diff.remove).select("field_key");
        if (r.error || (r.data ?? []).length !== diff.remove.length) throw new Error("Odebrání oboru se nezdařilo nebo se data mezitím změnila. Obnovte přehled.");
      }
      await onChanged();
      setNotice("Obory třídy byly uloženy.");
    } catch (e) { setError(e instanceof Error ? e.message : "Uložení selhalo."); } finally { setBusy(false); }
  };
  return <fieldset className="space-y-3" aria-describedby={`class-fields-help-${classId}`}>
    <legend className="text-sm font-medium">Obory třídy</legend>
    <p id={`class-fields-help-${classId}`} className="text-sm text-muted-foreground">Třída může mít více oborů. Vedoucí OV kteréhokoli z nich třídu spravuje.</p>
    <div className="grid gap-2 sm:grid-cols-2">{PRACTICE_FIELDS.map(f => { const id = `cf-${classId}-${f.value}`; return <div key={f.value} className="flex items-center gap-2">
      <Checkbox id={id} checked={selected.includes(f.value)} disabled={busy} onCheckedChange={v => setSelected(s => v === true ? [...new Set([...s, f.value])] : s.filter(x => x !== f.value))} />
      <Label htmlFor={id} className="font-normal">{f.label}</Label></div>; })}</div>
    {current.length === 1 && selected.length > 1 && <p role="note" className="text-sm text-muted-foreground">Po uložení budou žáci třídy bez oboru (nyní {practiceFieldLabel(current[0])}), dokud jim ho neurčíte v sekci Obory žáků.</p>}
    <Button disabled={busy || !dirty} onClick={() => void save()}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Uložit obory</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Odebrat obory třídy?</AlertDialogTitle>
      <AlertDialogDescription>Odeberete: {diff.remove.map(practiceFieldLabel).join(", ")}. Vedoucí OV těchto oborů ztratí přístup ke třídě, pokud nevede jiný její obor. Obor s navázanými daty odebrat nelze.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Zrušit</AlertDialogCancel><AlertDialogAction onClick={() => { setConfirm(false); void save(true); }}>Odebrat a uložit</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </fieldset>;
}
