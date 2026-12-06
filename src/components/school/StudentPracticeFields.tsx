import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { practiceFieldLabel, parsePracticeAccess, emptyPracticeAccess, practiceAssignmentFields } from "@/lib/practice-permissions";
import { effectiveStudentField, filterStudents, selectAllState, toggleAll, overwrittenCount } from "@/lib/student-practice-fields";
import { compareStudents, normalizeStudentName } from "@/lib/student-name";

type Row = { id: string; name: string; first_name: string; last_name: string; email: string };

export default function StudentPracticeFields({ classId, schoolId, fields }: { classId: string; schoolId: string; fields: string[] }) {
  const { user, role, viewAsRole } = useAuth();
  const access = useQuery({ queryKey: ["practice-assignment-access", schoolId, user?.id, role, viewAsRole], enabled: !!user && !!schoolId, retry: false, queryFn: async () => {
    const result = await supabase.rpc("my_practice_access");
    if (result.error) throw result.error;
    return parsePracticeAccess(result.data);
  } });
  const assignableFields = practiceAssignmentFields(access.data ?? emptyPracticeAccess(), schoolId, fields, !!access.data && role === "admin");
  const canAssign = assignableFields.length > 0;

  const [rows, setRows] = useState<Row[]>([]);
  const [assigned, setAssigned] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [field, setField] = useState(""); const [filter, setFilter] = useState("all"); const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const members = await supabase.from("class_members").select("user_id").eq("class_id", classId);
      if (members.error) throw members.error;
      const ids = (members.data ?? []).map(m => m.user_id);
      const [profiles, current] = await Promise.all([
        ids.length ? supabase.from("profiles").select("id,first_name,last_name,email").in("id", ids) : Promise.resolve({ data: [], error: null }),
        supabase.from("student_practice_fields").select("student_id,field_key").eq("class_id", classId),
      ]);
      if (profiles.error || current.error) throw new Error("load");
      setRows((profiles.data ?? []).map(p => normalizeStudentName({ id: p.id, first_name: p.first_name, last_name: p.last_name, email: p.email })).sort(compareStudents));
      setAssigned(Object.fromEntries((current.data ?? []).map(r => [r.student_id, r.field_key])));
    } catch { setError("Žáky a jejich obory se nepodařilo načíst. Zkuste to znovu."); }
    finally { setLoaded(true); }
  }, [classId]);
  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => filterStudents(rows, fields, assigned, filter, search), [rows, fields, assigned, filter, search]);
  const unassigned = rows.filter(r => !effectiveStudentField(fields, assigned[r.id])).length;
  const chosen = [...selected].filter(id => rows.some(r => r.id === id));

  if (fields.length < 1) return null;
  if (fields.length === 1) return <section className="space-y-1"><h3 className="font-semibold">Obory žáků</h3><p className="text-sm text-muted-foreground">Všichni žáci patří do oboru {practiceFieldLabel(fields[0])}.</p></section>;

  const assign = async () => {
    if (!canAssign || !assignableFields.includes(field)) return;
    setConfirm(false); setBusy(true); setError(""); setNotice("");
    const r = await supabase.rpc("practice_assign_student_fields", { p_class: classId, p_students: chosen, p_field: field });
    if (r.error) setError(r.error.message || "Přiřazení se nezdařilo.");
    else { setNotice(`Obor ${practiceFieldLabel(field)} přiřazen ${chosen.length} žákům.`); setSelected(new Set()); await load(); }
    setBusy(false);
  };
  const overwrite = overwrittenCount(chosen, assigned, field);
  const all = selectAllState(visible.map(r => r.id), selected);

  return <section className="space-y-3" aria-labelledby="spf-title">
    <div className="flex flex-wrap items-center gap-2"><h3 id="spf-title" className="font-semibold">Obory žáků</h3>{unassigned > 0 && <Badge variant="destructive">Bez oboru: {unassigned}</Badge>}</div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {!loaded ? <p role="status" className="text-sm text-muted-foreground">Načítám žáky…</p> : !rows.length ? <p className="text-sm text-muted-foreground">Třída nemá žádné žáky.</p> : <>
      <div className="flex flex-wrap gap-2">
        <Input aria-label="Hledat žáka" placeholder="Hledat žáka" className="sm:max-w-xs" value={search} onChange={e => setSearch(e.target.value)} />
        <Select value={filter} onValueChange={setFilter}><SelectTrigger aria-label="Filtr oboru" className="w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Všichni žáci</SelectItem><SelectItem value="unassigned">Nepřiřazení</SelectItem>{fields.map(f => <SelectItem key={f} value={f}>{practiceFieldLabel(f)}</SelectItem>)}</SelectContent></Select>
      </div>
      {canAssign && <Label className="flex items-center gap-2 text-sm"><Checkbox checked={all} disabled={!visible.length} onCheckedChange={() => setSelected(s => toggleAll(visible.map(r => r.id), s))} />Vybrat vše ({visible.length})</Label>}
      <ul className="divide-y divide-border rounded-md border border-border">
        {visible.map(r => { const f = effectiveStudentField(fields, assigned[r.id]); return <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <Label className="flex min-w-0 items-center gap-2">{canAssign && <Checkbox checked={selected.has(r.id)} onCheckedChange={v => setSelected(s => { const n = new Set(s); if (v === true) n.add(r.id); else n.delete(r.id); return n; })} />}<span className="break-words">{r.name}</span></Label>
          {f ? <Badge variant="outline">{practiceFieldLabel(f)}</Badge> : <Badge variant="destructive">Bez oboru</Badge>}
        </li>; })}
        {!visible.length && <li className="px-3 py-2 text-sm text-muted-foreground">Žádný žák neodpovídá filtru.</li>}
      </ul>
      {canAssign && <div className="sticky bottom-0 flex flex-wrap items-end gap-2 bg-background py-2">
        <Select value={field} onValueChange={setField}><SelectTrigger aria-label="Obor k přiřazení" className="w-56"><SelectValue placeholder="Vyberte obor" /></SelectTrigger><SelectContent>{assignableFields.map(f => <SelectItem key={f} value={f}>{practiceFieldLabel(f)}</SelectItem>)}</SelectContent></Select>
        <Button disabled={busy || !field || !chosen.length} onClick={() => overwrite ? setConfirm(true) : void assign()}>Přiřadit vybraným ({chosen.length})</Button>
      </div>}
      {canAssign && confirm && <div role="alertdialog" aria-label="Potvrzení přepsání oboru" className="rounded-md border border-border p-3 text-sm space-y-2"><p>{overwrite} vybraných žáků už má jiný obor. Opravdu jej změnit na {practiceFieldLabel(field)}?</p><div className="flex gap-2"><Button size="sm" onClick={() => void assign()}>Ano, změnit</Button><Button size="sm" variant="outline" onClick={() => setConfirm(false)}>Zrušit</Button></div></div>}
    </>}
  </section>;
}
