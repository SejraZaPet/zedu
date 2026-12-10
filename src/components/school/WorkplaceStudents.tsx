import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { SearchField } from "@/components/ui/search-field";
import { ArrowRightLeft, CalendarDays, UserPlus, UserMinus } from "lucide-react";
import { practiceToday, dateRangeValid, practiceFieldLabel, parsePracticeAccess, emptyPracticeAccess, practiceAssignmentFields } from "@/lib/practice-permissions";
import { selectAllState, toggleAll } from "@/lib/student-practice-fields";
import { defaultWorkplaceEnd, defaultWorkplaceStart, schoolYearEnd, workplaceCandidates, workplaceConflicts, overlapsWorkplace, placementClassMismatch, workplaceActionCapabilities, workplaceActionError, workplaceMoveTargets, type WorkplaceAssignment, type WorkplaceStudentData } from "@/lib/workplace-students";
import { compareStudents, formatStudentName, normalizeStudentName } from "@/lib/student-name";
import { czDate } from "@/lib/practice-date-format";

const rpc = (name: string, args: Record<string, unknown>) => (supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> }).rpc(name, args);

type ConfirmMove = { kind: "add" } | { kind: "single"; placement: WorkplaceAssignment } | null;

export default function WorkplaceStudents({ schoolId, workplaceId, fields, archived = false }: { schoolId: string; workplaceId: string; fields: string[]; archived?: boolean }) {
  const { user, role, viewAsRole } = useAuth();
  const access = useQuery({ queryKey: ["practice-assignment-access", schoolId, user?.id, role, viewAsRole], enabled: !!user && !!schoolId, retry: false, queryFn: async () => {
    const result = await supabase.rpc("my_practice_access");
    if (result.error) throw result.error;
    return parsePracticeAccess(result.data);
  } });
  const assignableFields = practiceAssignmentFields(access.data ?? emptyPracticeAccess(), schoolId, fields, !!access.data && role === "admin");
  const canAssign = assignableFields.length > 0;
  const query = useQuery({ queryKey: ["workplace-students", "capabilities-v2", schoolId, user?.id, viewAsRole], enabled: !!schoolId && !!user, staleTime: 15000, retry: false, queryFn: async () => {
    const r = await rpc("practice_workplace_student_data", { p_school: schoolId });
    if (r.error) throw new Error("Přiřazení žáků se nepodařilo načíst.");
    const payload = r.data as WorkplaceStudentData;
    return { ...payload, students: payload.students.map(normalizeStudentName).sort(compareStudents) };
  } });
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(new Set<string>());
  const [classes, setClasses] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [onlyFree, setOnlyFree] = useState(true);
  const [from, setFrom] = useState(practiceToday);
  const [to, setTo] = useState(() => schoolYearEnd(practiceToday()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ending, setEnding] = useState<string | null>(null);
  const [confirmMove, setConfirmMove] = useState<ConfirmMove>(null);
  const [moving, setMoving] = useState<WorkplaceAssignment | null>(null);
  const [period, setPeriod] = useState<WorkplaceAssignment | null>(null);
  const [moveTarget, setMoveTarget] = useState("");
  const [actionFrom, setActionFrom] = useState(practiceToday);
  const [actionTo, setActionTo] = useState(() => schoolYearEnd(practiceToday()));

  const data = query.data;
  const capabilities = workplaceActionCapabilities(data);
  const canEnd = canAssign && capabilities.end && !archived;
  const canMove = canAssign && capabilities.move && !archived;
  const matching = useMemo(() => data?.students.filter(s => !!s.field_key && assignableFields.includes(s.field_key)) ?? [], [data, assignableFields]);
  const visible = data ? workplaceCandidates(data, assignableFields, classes, search, onlyFree, from, to) : [];
  const studentFor = (assignment: WorkplaceAssignment) => {
    const student = data?.students.find(s => s.student_id === assignment.student_id && s.class_id === assignment.class_id) ?? data?.students.find(s => s.student_id === assignment.student_id);
    return student ? normalizeStudentName(student) : normalizeStudentName({ student_id: assignment.student_id, class_id: assignment.class_id, class_name: assignment.class_name ?? "", field_key: null, period_to: null, first_name: assignment.first_name ?? "", last_name: assignment.last_name ?? "", email: assignment.email, name: "Dřívější žák" });
  };
  const byStudent = (a: WorkplaceAssignment, b: WorkplaceAssignment) => compareStudents(studentFor(a), studentFor(b)) || a.valid_from.localeCompare(b.valid_from) || a.id.localeCompare(b.id);
  const current = data?.placements.filter(a => a.workplace_id === workplaceId && overlapsWorkplace(a, practiceToday(), practiceToday())).sort(byStudent) ?? [];
  const history = data?.placements.filter(a => a.workplace_id === workplaceId && !current.some(c => c.id === a.id)).sort(byStudent) ?? [];
  const classOptions = [...new Map(matching.map(s => [s.class_id, s.class_name])).entries()];
  const periodsQuery = useQuery({ queryKey: ["workplace-students-periods", schoolId, user?.id, viewAsRole], enabled: !!schoolId && !!user && canAssign, staleTime: 60000, retry: false, queryFn: async () => {
    const r = await supabase.from("class_practice_periods").select("class_id,valid_from,valid_to").eq("school_id", schoolId);
    return r.error ? [] : r.data ?? [];
  } });
  // Students of a matching class without a recorded field: shown but never selectable.
  const needle = search.trim().toLocaleLowerCase("cs");
  const withoutField = (data?.students ?? []).filter(s => !s.field_key && classOptions.some(([id]) => id === s.class_id) && (!classes.length || classes.includes(s.class_id)) && (!needle || formatStudentName(s).toLocaleLowerCase("cs").includes(needle))).sort(compareStudents);
  const conflicts = data ? workplaceConflicts(data, [...selected], from, to) : [];

  const enter = (classId?: string) => {
    if (!canAssign) return;
    const ids = classId ? [classId] : classOptions.map(([id]) => id);
    const start = defaultWorkplaceStart(practiceToday(), (periodsQuery.data ?? []).filter(p => ids.includes(p.class_id)));
    setSelected(new Set()); setClasses(classId ? [classId] : []); setSearch(""); setOnlyFree(true); setFrom(start);
    setTo(defaultWorkplaceEnd(start, classId ? matching.filter(s => s.class_id === classId) : matching)); setError(""); setOpen(true);
  };
  const save = async (allowMove = false) => {
    if (!canAssign) return;
    if (!dateRangeValid(from, to) || !selected.size || selected.size > 500) { setError("Vyberte žáky a platné období (nejvýše 500 žáků)."); return; }
    if (conflicts.length && !canMove) { setError(workplaceActionError()); return; }
    if (conflicts.length && !allowMove) { setConfirmMove({ kind: "add" }); return; }
    if (conflicts.length && conflicts.length !== selected.size) { setError("Přesun a nové přiřazení proveďte ve dvou samostatných skupinách."); return; }
    const chosen = data ? workplaceCandidates(data, assignableFields, classes, "", false, from, to).filter(s => selected.has(s.student_id)) : [];
    if (chosen.length !== selected.size) { setError("Obnovte výběr třídy. U každého žáka musí být ověřena třída, kde je členem."); return; }
    if (conflicts.length && !canMove) { setError(workplaceActionError()); return; }
    setBusy(true); setError("");
    try {
      const r = conflicts.length
        ? await rpc("practice_move_students", { p_workplace: workplaceId, p_students: chosen.map(s => s.student_id), p_from: from, p_to: to })
        : await rpc("practice_assign_students_to_workplace_classes", { p_workplace: workplaceId, p_students: chosen.map(s => s.student_id), p_classes: chosen.map(s => s.class_id), p_from: from, p_to: to, p_move: false });
      if (r.error) throw r.error;
      await query.refetch();
      setNotice(conflicts.length ? `Přesunuto žáků: ${selected.size}. Původní přiřazení zůstávají v historii.` : `Přidáno žáků: ${r.data}.`);
      setOpen(false); setSelected(new Set()); setConfirmMove(null);
    } catch { setError(workplaceActionError()); } finally { setBusy(false); }
  };
  const openMove = (assignment: WorkplaceAssignment) => {
    const student = studentFor(assignment);
    const start = assignment.valid_from > practiceToday() ? assignment.valid_from : practiceToday();
    setMoving(assignment); setMoveTarget(""); setActionFrom(start); setActionTo(defaultWorkplaceEnd(start, [student])); setError("");
  };
  const openPeriod = (assignment: WorkplaceAssignment) => {
    const student = studentFor(assignment);
    const start = assignment.valid_from > practiceToday() ? assignment.valid_from : practiceToday();
    const end = defaultWorkplaceEnd(start, [student]);
    setPeriod(assignment); setActionFrom(start); setActionTo(end >= start ? end : assignment.valid_to); setError("");
  };
  const move = async () => {
    if (!moving || !canMove) return;
    if (!moveTarget || !dateRangeValid(actionFrom, actionTo)) { setError("Vyberte cílové pracoviště a platné období."); return; }
    setConfirmMove({ kind: "single", placement: moving });
  };
  const runSingleMove = async (assignment: WorkplaceAssignment) => {
    if (!moveTarget || !dateRangeValid(actionFrom, actionTo)) return;
    setBusy(true); setError("");
    try {
      const r = await rpc("practice_move_students", { p_workplace: moveTarget, p_students: [assignment.student_id], p_from: actionFrom, p_to: actionTo });
      if (r.error) throw r.error;
      await query.refetch(); setNotice("Žák byl přesunut. Původní přiřazení zůstává v historii."); setMoving(null); setConfirmMove(null);
    } catch { setError(workplaceActionError()); setConfirmMove(null); } finally { setBusy(false); }
  };
  const changePeriod = async () => {
    if (!period || !canMove) return;
    if (!dateRangeValid(actionFrom, actionTo)) { setError("Vyberte platné období."); return; }
    setBusy(true); setError("");
    try {
      const r = await rpc("practice_move_students", { p_workplace: workplaceId, p_students: [period.student_id], p_from: actionFrom, p_to: actionTo });
      if (r.error) throw r.error;
      await query.refetch(); setNotice("Období bylo změněno. Původní přiřazení zůstává v historii."); setPeriod(null);
    } catch { setError(workplaceActionError()); } finally { setBusy(false); }
  };
  const end = async () => {
    if (!ending || !canEnd) return;
    setBusy(true); setError("");
    try {
      const r = await rpc("practice_end_workplace_student", { p_placement: ending });
      if (r.error) throw r.error;
      await query.refetch(); setNotice("Přiřazení bylo ukončeno. Historie zůstává.");
    } catch { setError(workplaceActionError()); } finally { setBusy(false); setEnding(null); }
  };
  const dateFields = (prefix: string) => <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2"><div><Label htmlFor={`${prefix}-from`}>Od</Label><Input id={`${prefix}-from`} type="date" value={actionFrom} onChange={e => setActionFrom(e.target.value)} /></div><div><Label htmlFor={`${prefix}-to`}>Do</Label><Input id={`${prefix}-to`} type="date" value={actionTo} onChange={e => setActionTo(e.target.value)} /></div></div>;

  return <section className="space-y-3 border-t border-border pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">Aktuálně zde: {query.isPending ? "…" : query.isError ? "—" : current.length} žáků</span>{canAssign && <Button variant="outline" size="sm" disabled={archived || !data || busy} onClick={() => enter()}><UserPlus className="mr-2 h-4 w-4" />Přidat žáky</Button>}</div>
    {query.isError && <p className="text-sm text-muted-foreground">Přiřazení žáků se nepodařilo načíst.</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}{error && !open && !moving && !period && <p role="alert" className="text-destructive">{error}</p>}
    {current.map(a => <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2"><div><strong className="text-sm">{formatStudentName(studentFor(a))}</strong><p className="text-xs text-muted-foreground">{czDate(a.valid_from)} – {czDate(a.valid_to)}{a.class_name ? ` · ${a.class_name}` : ""}</p>{data && placementClassMismatch(data, a) && <p role="alert" className="text-xs text-destructive">Žák není členem třídy.</p>}</div>{(canMove || canEnd) && <div className="flex flex-wrap gap-2">{canMove && <><Button size="sm" variant="ghost" disabled={busy} onClick={() => openMove(a)}><ArrowRightLeft className="mr-1 h-4 w-4" />Přesunout jinam</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => openPeriod(a)}><CalendarDays className="mr-1 h-4 w-4" />Změnit období</Button></>}{canEnd && <Button size="sm" variant="outline" disabled={busy} onClick={() => setEnding(a.id)}><UserMinus className="mr-1 h-4 w-4" />Ukončit</Button>}</div>}</div>)}
    {canAssign && data && !archived && classOptions.map(([id, name]) => { const count = workplaceCandidates(data, assignableFields, [id], "", true, practiceToday(), practiceToday()).length; return count > 0 ? <Button key={id} variant="link" size="sm" onClick={() => enter(id)}>{name}: bez pracoviště {count}</Button> : null; })}
    {data && !current.length && <p className="text-sm text-muted-foreground">Pracoviště je nyní bez žáků.</p>}
    <details><summary className="cursor-pointer text-sm">Historie přiřazení ({history.length})</summary>{history.map(a => <div key={a.id} className="py-1 text-sm"><p>{formatStudentName(studentFor(a))} · {czDate(a.valid_from)} – {czDate(a.valid_to)}{a.ended_at ? " · Ukončeno" : " · Plánováno"}</p>{data && placementClassMismatch(data, a) && <p role="alert" className="text-xs text-destructive">Žák není členem třídy{a.class_name ? ` ${a.class_name}` : ""}.</p>}</div>)}</details>

    <Dialog open={canAssign && open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="flex max-h-[92dvh] flex-col gap-3 overflow-hidden sm:max-w-2xl"><DialogHeader><DialogTitle>Přidat žáky</DialogTitle><DialogDescription>{data?.workplaces.find(w => w.id === workplaceId)?.name} · {fields.map(practiceFieldLabel).join(", ")}</DialogDescription></DialogHeader>
      <div className="min-h-0 space-y-4 overflow-y-auto pr-1"><div className="grid grid-cols-2 gap-3"><div><Label htmlFor={`from-${workplaceId}`}>Od</Label><Input id={`from-${workplaceId}`} type="date" value={from} onChange={e => setFrom(e.target.value)} /></div><div><Label htmlFor={`to-${workplaceId}`}>Do</Label><Input id={`to-${workplaceId}`} type="date" value={to} onChange={e => setTo(e.target.value)} /></div></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setTo(defaultWorkplaceEnd(from, matching.filter(s => !classes.length || classes.includes(s.class_id))))}>Do konce období praxe</Button><Button size="sm" variant="outline" onClick={() => setTo(schoolYearEnd(from))}>Do konce školního roku</Button></div>
      <fieldset className="flex flex-wrap gap-3"><legend className="mb-2 text-sm font-medium">Třídy</legend>{classOptions.map(([id, name]) => <Label key={id} className="flex items-center gap-2"><Checkbox checked={classes.includes(id)} onCheckedChange={v => { const next = v === true ? [...classes, id] : classes.filter(c => c !== id); setClasses(next); setTo(defaultWorkplaceEnd(from, matching.filter(s => !next.length || next.includes(s.class_id)))); }} />{name}</Label>)}</fieldset>
      <SearchField label="Hledat žáka" value={search} onChange={setSearch} /><Label className="flex items-center gap-2"><Checkbox checked={onlyFree} onCheckedChange={v => setOnlyFree(v === true)} />Jen žáci bez pracoviště v tomto období</Label>
      <Label className="flex items-center gap-2 border-b border-border pb-3"><Checkbox checked={selectAllState(visible.map(s => s.student_id), selected)} onCheckedChange={() => setSelected(toggleAll(visible.map(s => s.student_id), selected))} />Vybrat vše (viditelné)</Label>
      {visible.map(s => { const a = data?.placements.find(a => a.student_id === s.student_id && overlapsWorkplace(a, from, to)); return <Label key={`${s.student_id}-${s.class_id}`} className="flex items-start gap-3 rounded-md border border-border p-3"><Checkbox checked={selected.has(s.student_id)} onCheckedChange={v => setSelected(old => { const next = new Set(old); if (v === true) next.add(s.student_id); else next.delete(s.student_id); return next; })} /><span className="min-w-0 break-words"><strong>{formatStudentName(s)}</strong><span className="block text-sm text-muted-foreground">{s.class_name} · {practiceFieldLabel(s.field_key ?? "")}</span>{a && <span className="block text-sm text-destructive">Je na: {data?.workplaces.find(w => w.id === a.workplace_id)?.name ?? "Jiném pracovišti"}</span>}</span></Label>; })}
      {withoutField.map(s => <div key={`nofield-${s.student_id}-${s.class_id}`} aria-disabled="true" className="flex items-start gap-3 rounded-md border border-dashed border-border p-3 text-muted-foreground opacity-70"><Checkbox disabled checked={false} aria-label={`${formatStudentName(s)} nelze vybrat`} /><span className="min-w-0 break-words"><strong>{formatStudentName(s)}</strong><span className="block text-sm">{s.class_name} · Nemá přiřazený obor – nastav v <Link className="underline" to="/skola?view=practice-classes">Obory žáků</Link></span></span></div>)}
      {!visible.length && <p className="text-muted-foreground">Žádní žáci odpovídající výběru.</p>}{error && <p role="alert" className="text-destructive">{error}</p>}</div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background pt-3"><span className="text-sm">Vybráno: {selected.size}</span><Button disabled={busy || !selected.size} onClick={() => void save()}><UserPlus className="mr-2 h-4 w-4" />Přidat vybrané ({selected.size})</Button></div>
    </DialogContent></Dialog>

    <Dialog open={canMove && !!moving} onOpenChange={value => { if (!busy && !value) setMoving(null); }}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Přesunout žáka</DialogTitle><DialogDescription>{moving ? formatStudentName(studentFor(moving)) : ""} · původní přiřazení zůstane v historii.</DialogDescription></DialogHeader><div className="space-y-3"><div><Label htmlFor={`move-target-${workplaceId}`}>Nové pracoviště</Label><select id={`move-target-${workplaceId}`} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={moveTarget} onChange={e => setMoveTarget(e.target.value)}><option value="">Vyberte pracoviště</option>{moving && data && workplaceMoveTargets(data, studentFor(moving), workplaceId, assignableFields).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>{dateFields(`move-${workplaceId}`)}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" disabled={busy} onClick={() => void move()}>Přesunout žáka</Button></div></DialogContent></Dialog>

    <Dialog open={canMove && !!period} onOpenChange={value => { if (!busy && !value) setPeriod(null); }}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Změnit období</DialogTitle><DialogDescription>{period ? formatStudentName(studentFor(period)) : ""} · nové období se uloží bez ručního ukončování.</DialogDescription></DialogHeader><div className="space-y-3">{dateFields(`period-${workplaceId}`)}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" disabled={busy} onClick={() => void changePeriod()}>Uložit nové období</Button></div></DialogContent></Dialog>

    <AlertDialog open={canEnd && !!ending} onOpenChange={v => { if (!busy && !v) setEnding(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Ukončit přiřazení?</AlertDialogTitle><AlertDialogDescription>Žák přestane být přiřazen na tomto pracovišti. Historie zůstává.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Ponechat</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={() => void end()}>Ukončit</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={canMove && !!confirmMove} onOpenChange={value => { if (!busy && !value) setConfirmMove(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Potvrdit přesun</AlertDialogTitle><AlertDialogDescription>{confirmMove?.kind === "add" ? `Přesune se ${conflicts.length} žáků z jiných pracovišť. Pokračovat?` : "Žák se přesune na nové pracoviště. Původní přiřazení zůstane v historii."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Zrušit</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={() => { if (confirmMove?.kind === "add") void save(true); else if (confirmMove?.kind === "single") void runSingleMove(confirmMove.placement); }}>Pokračovat</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
