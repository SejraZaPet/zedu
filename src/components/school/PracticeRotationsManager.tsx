import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { practiceToday, dateRangeValid } from "@/lib/practice-permissions";
import { conflictingRotationPresets, generateRotationDays, groupRotationWeeks, validateRotation, type RotationDay } from "@/lib/practice-rotations";
import { Plus, RefreshCw, CalendarDays, ChevronDown } from "lucide-react";
import { workplaceAssignable } from "@/lib/practice-employers";
import { loadClassPracticeRoster, type NamedPracticeRosterRow } from "@/lib/practice-student-names";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import PracticeHelp, { PRACTICE_HELP } from "./PracticeHelp";
import { PracticePill } from "@/components/practice/PracticeVisual";
import { czDate } from "@/lib/practice-date-format";

type Preset = Tables<"practice_rotation_presets">;
type Placement = Tables<"practice_placements">;
type Exception = Tables<"practice_rotation_exceptions">;
const weekdayNames = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

export default function PracticeRotationsManager({ classId, schoolId, periods, teacherLayout = false }: { classId: string; schoolId: string; periods: readonly { valid_from: string; valid_to: string | null }[]; teacherLayout?: boolean }) {
  const { role } = useAuth();
  const [presets, setPresets] = useState<Preset[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  const [roster, setRoster] = useState<NamedPracticeRosterRow[]>([]);
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [student, setStudent] = useState("class");
  const [from, setFrom] = useState(practiceToday);
  const [to, setTo] = useState(practiceToday);
  const [days, setDays] = useState<number[]>([1]);
  const [parity, setParity] = useState("all");
  const [block, setBlock] = useState(false);
  const [note, setNote] = useState("");
  const [site] = useState("");
  const [mode, setMode] = useState("exclude");
  const [calendar, setCalendar] = useState<RotationDay[]>([]);
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [results, rosterRows] = await Promise.all([
        Promise.all([
          supabase.from("practice_rotation_presets").select("*").eq("class_id", classId).order("created_at", { ascending: false }),
          supabase.from("practice_placements").select("*").eq("class_id", classId).order("created_at", { ascending: false }),
          supabase.from("practice_rotation_exceptions").select("*").eq("class_id", classId).order("created_at", { ascending: false }),
          supabase.from("practice_workplaces").select("id,name,field_keys,company_id,archived_at").eq("school_id", schoolId).is("archived_at", null),
          supabase.from("class_practice_fields").select("field_key").eq("class_id", classId),
          supabase.from("practice_companies").select("id,archived_at").eq("school_id", schoolId).is("archived_at", null),
        ]),
        loadClassPracticeRoster(classId),
      ]);
      if (results.some(r => r.error)) throw new Error("Turnusy a přiřazení se nepodařilo načíst. Zkuste to znovu.");
      const byPlacement = (a: Placement, b: Placement) => compareStudents(rosterRows.find(r => r.student_id === a.student_id) ?? { student_id: a.student_id }, rosterRows.find(r => r.student_id === b.student_id) ?? { student_id: b.student_id }) || a.valid_from.localeCompare(b.valid_from) || a.id.localeCompare(b.id);
      setPresets(results[0].data ?? []);
      setPlacements([...(results[1].data ?? [])].sort(byPlacement));
      setExceptions(results[2].data ?? []);
      setRoster(rosterRows);
      const field = (results[4].data ?? []).map(f => f.field_key);
      setSites((results[3].data ?? []).filter(w => workplaceAssignable(w, results[5].data ?? [], field)));
    } catch (e) { setError(e instanceof Error ? e.message : "Načtení selhalo."); }
    finally { setLoading(false); }
  }, [classId, schoolId]);

  useEffect(() => { setCalendar([]); setStudent("class"); setFormOpen(false); void load(); }, [load]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { if (!loading) setLoaded(true); }, [loading]);
  const mutate = async (action: () => Promise<void>, success: string) => {
    setBusy(true); setError(""); setNotice("");
    try { await action(); await load(); setCalendar([]); setNotice(success); }
    catch (e) { setError(e instanceof Error ? e.message : "Uložení selhalo."); }
    finally { setBusy(false); }
  };
  const common = () => {
    if (!dateRangeValid(from, to)) throw new Error("Vyberte platný rozsah dat.");
    return { school_id: schoolId, class_id: classId, student_id: student === "class" ? null : student, valid_from: from, valid_to: to, note: note.trim() };
  };
  const preset = () => ({ ...common(), weekdays: block ? [1, 2, 3, 4, 5, 6, 7] : days, week_parity: block ? "all" : parity, fixed_block: block, ended_at: null });
  const preview = (draft: boolean) => {
    setError("");
    try {
      const p = preset();
      if (draft) validateRotation(p);
      setCalendar(generateRotationDays({ from, to, schoolId, classId, studentId: student === "class" ? undefined : student, presets: draft ? [...presets.filter(r => r.student_id !== p.student_id), p] : presets, exceptions, periods }));
    } catch (e) { setError(e instanceof Error ? e.message : "Náhled se nezdařil."); }
  };
  const add = (kind: "preset" | "placement" | "exception") => mutate(async () => {
    const c = common();
    if (kind === "placement" && (student === "class" || !site)) throw new Error("Vyberte žáka a pracoviště.");
    if (kind === "exception" && !c.note) throw new Error("Výjimka vyžaduje důvod.");
    if (kind === "preset") {
      validateRotation(preset());
      if (conflictingRotationPresets(presets, preset()).length) throw new Error("Předvolby pro stejný cíl se překrývají; nejprve ukončete původní");
    }
    const r = kind === "preset" ? await supabase.from("practice_rotation_presets").insert(preset()) : kind === "placement" ? await supabase.from("practice_placements").insert({ ...c, student_id: student, workplace_id: site }) : await supabase.from("practice_rotation_exceptions").insert({ ...c, mode });
    if (r.error) throw new Error(r.error.message);
  }, "Záznam byl uložen do historie.");
  const end = (table: "practice_rotation_presets" | "practice_placements" | "practice_rotation_exceptions", id: string) => mutate(async () => {
    const r = await supabase.from(table).update({ ended_at: new Date().toISOString() }).eq("id", id).eq("school_id", schoolId).is("ended_at", null).select("id");
    if (r.error || r.data?.length !== 1) throw new Error("Ukončení se nezdařilo nebo se záznam změnil.");
  }, "Záznam byl ukončen; historie zůstává.");
  const who = (id: string | null) => {
    if (!id) return "Celá třída";
    const row = roster.find(r => r.student_id === id);
    return row ? formatStudentName(row) : "Dřívější žák";
  };
  const conflicts = error.includes("Předvolby pro stejný cíl se překrývají") && dateRangeValid(from, to) ? conflictingRotationPresets(presets, preset()) : [];
  const showOriginal = (id: string) => {
    const button = document.getElementById(`rotation-end-${id}`);
    button?.scrollIntoView({ behavior: "smooth", block: "center" }); button?.focus();
  };
  const parityLabel = (presetRow: Preset) => presetRow.fixed_block ? "Pevný blok" : `${presetRow.weekdays.map(d => weekdayNames[d - 1]).join(", ")} · ${presetRow.week_parity === "all" ? "všechny" : presetRow.week_parity === "even" ? "sudé" : "liché"} týdny`;

  const exceptionContent = <div className="space-y-3 pt-4">
    <SearchableSelect value={mode} onValueChange={setMode} label="Výjimka praxe" options={[{ value: "exclude", label: "Bez praxe" }, { value: "include", label: "Zařadit den do praxe" }]} />
    {teacherLayout && <Textarea aria-label="Důvod výjimky" placeholder="Důvod nebo poznámka" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />}
    <Button className="practice-button-outline" variant="outline" disabled={busy || !note.trim()} onClick={() => void add("exception")}>Přidat výjimku</Button>
  </div>;
  const historyContent = <div className="divide-y divide-border pt-3">
    {!presets.length && !placements.length && !exceptions.length && <p className="py-3 text-sm text-muted-foreground">Zatím nejsou předvolby, přiřazení ani výjimky.</p>}
    {presets.map(r => <div key={r.id} className="space-y-2 py-3 text-sm"><strong>Předvolba · {who(r.student_id)}</strong><p>{czDate(r.valid_from)} – {czDate(r.valid_to)} · {parityLabel(r)}</p><PracticePill tone={r.ended_at ? "off" : "ok"}>{r.ended_at ? "Ukončeno" : "Platí"}</PracticePill>{!r.ended_at && <Button id={teacherLayout ? `history-rotation-end-${r.id}` : `rotation-end-${r.id}`} className="practice-button-outline" variant="outline" size="sm" disabled={busy} onClick={() => void end("practice_rotation_presets", r.id)}>Ukončit předvolbu</Button>}</div>)}
    {placements.map(r => <div key={r.id} className="space-y-2 py-3 text-sm"><strong>{who(r.student_id)} → {sites.find(w => w.id === r.workplace_id)?.name ?? "Dřívější pracoviště"}</strong><p>{czDate(r.valid_from)} – {czDate(r.valid_to)}</p>{r.ended_at ? <PracticePill>Ukončeno</PracticePill> : <Button className="practice-button-outline" variant="outline" size="sm" disabled={busy} onClick={() => void end("practice_placements", r.id)}>Ukončit přiřazení</Button>}</div>)}
    {exceptions.map(r => <div key={r.id} className="space-y-2 py-3 text-sm"><strong>{who(r.student_id)} · {r.mode === "exclude" ? "Bez praxe" : "Zařazení"}</strong><p>{czDate(r.valid_from)} – {czDate(r.valid_to)} · {r.note}</p>{r.ended_at ? <PracticePill>Ukončeno</PracticePill> : <Button className="practice-button-outline" variant="outline" size="sm" disabled={busy} onClick={() => void end("practice_rotation_exceptions", r.id)}>Ukončit výjimku</Button>}</div>)}
  </div>;

  return <section className={teacherLayout ? "space-y-5" : "space-y-5 border-t border-border pt-6"}>
    <section className={teacherLayout ? "practice-card space-y-5" : "space-y-5"}>
      <div className="practice-toolbar"><div className="practice-settings-heading">{teacherLayout && <span className="practice-settings-number">2</span>}<h3 className="font-heading text-xl">Dny praxe a turnusy</h3><PracticeHelp label="Dny praxe a turnusy">{PRACTICE_HELP.rotations}</PracticeHelp></div><Button className="practice-button-outline" variant="outline" disabled={loading || busy} onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Obnovit turnusy</Button></div>
      {error && <div role="alert" className="space-y-2 text-destructive"><p>{error}</p>{error.includes("Předvolby pro stejný cíl se překrývají") && <><p className="text-sm">Pro stejnou třídu nebo žáka už v těchto dnech platí jiný turnus. Nejprve zkontrolujte a ukončete původní předvolbu v historii; pak uložte novou. Ukončení zachová historii a nemění období praxe třídy.</p>{conflicts.length ? conflicts.map(r => <Button key={r.id} type="button" variant="outline" size="sm" className="h-auto max-w-full whitespace-normal py-2 text-left" onClick={() => showOriginal(r.id)}>Ukončit původní · {who(r.student_id)} ({czDate(r.valid_from)} – {czDate(r.valid_to)})</Button>) : <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Obnovit původní předvolby</Button>}</>}</div>}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      {!periods.length && <p role="status" className="text-sm text-muted-foreground">Třída nemá uložené období praxe. Samotný turnus ani přiřazení na pracoviště deník žákům nezpřístupní.</p>}
      {loading && !loaded ? <p role="status">Načítám turnusy…</p> : <>
        <p className="text-sm text-muted-foreground">České svátky jsou vyřazeny. Školní prázdniny a ředitelské volno zatím nejsou propojené.</p>
        {teacherLayout && <div className="space-y-3">{presets.filter(r => !r.ended_at).map(r => <div key={r.id} className="practice-setting-row"><div className="practice-toolbar"><div><strong>{who(r.student_id)} · {parityLabel(r)}</strong><p className="text-muted-foreground">{czDate(r.valid_from)} – {czDate(r.valid_to)}</p></div><PracticePill tone="ok">Platí</PracticePill></div><Button id={`rotation-end-${r.id}`} className="practice-button-outline mt-3" variant="outline" size="sm" disabled={busy} onClick={() => void end("practice_rotation_presets", r.id)}>Ukončit</Button></div>)}</div>}
        {teacherLayout && <Button className="practice-button-outline w-full sm:w-auto" variant="outline" aria-expanded={formOpen} onClick={() => setFormOpen(open => !open)}><Plus className="mr-2 h-4 w-4" />{formOpen ? "Zavřít novou předvolbu" : "Nová předvolba"}<ChevronDown className={`ml-2 h-4 w-4 transition-transform ${formOpen ? "rotate-180" : ""}`} /></Button>}
        {(!teacherLayout || formOpen) && <div className="space-y-4 border-t border-border pt-5">
          <div className="flex items-center gap-1"><span className="text-sm font-medium">Pro koho</span><PracticeHelp label="Pro koho">{PRACTICE_HELP.who}</PracticeHelp></div>
          {teacherLayout ? <><div className="practice-segmented" role="group" aria-label="Pro koho platí předvolba"><Button type="button" variant="ghost" aria-pressed={student === "class"} onClick={() => { setStudent("class"); setCalendar([]); }}>Celá třída</Button><Button type="button" variant="ghost" aria-pressed={student !== "class"} disabled={!roster.length} onClick={() => { if (student === "class" && roster[0]) setStudent(roster[0].student_id); setCalendar([]); }}>Vybraní žáci</Button></div>{student !== "class" && <SearchableSelect value={student} onValueChange={v => { setStudent(v); setCalendar([]); }} label="Vybraní žáci" options={roster.map(r => ({ value: r.student_id, label: formatStudentName(r) }))} />}</> : <SearchableSelect value={student} onValueChange={v => { setStudent(v); setCalendar([]); }} label="Pro koho" options={[{ value: "class", label: "Celá třída" }, ...roster.map(r => ({ value: r.student_id, label: formatStudentName(r) }))]} />}
          <div className="grid gap-3 sm:grid-cols-2"><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor="rotation-from">Turnus od</Label><PracticeHelp label="Turnus od">{PRACTICE_HELP.rotationFrom}</PracticeHelp></div><Input id="rotation-from" type="date" value={from} onChange={e => { setFrom(e.target.value); setCalendar([]); }} /></div><div className="min-w-0"><div className="flex items-center gap-1"><Label htmlFor="rotation-to">Turnus do</Label><PracticeHelp label="Turnus do">{PRACTICE_HELP.rotationTo}</PracticeHelp></div><Input id="rotation-to" type="date" min={from} value={to} onChange={e => { setTo(e.target.value); setCalendar([]); }} /></div></div>
          <div className="flex items-center gap-1"><Label className="flex min-h-11 items-center gap-2"><Checkbox checked={block} onCheckedChange={v => setBlock(v === true)} />Pevný blok</Label><PracticeHelp label="Pevný blok">{PRACTICE_HELP.block}</PracticeHelp></div>
          {!block && <><fieldset><legend className="mb-2 text-sm font-medium"><span className="inline-flex items-center gap-1">Dny v týdnu<PracticeHelp label="Dny v týdnu">{PRACTICE_HELP.days}</PracticeHelp></span></legend>{teacherLayout ? <div className="practice-choice-chips">{weekdayNames.map((d, i) => <Button type="button" variant="ghost" key={d} className="practice-choice-chip" aria-pressed={days.includes(i + 1)} onClick={() => setDays(days.includes(i + 1) ? days.filter(n => n !== i + 1) : [...days, i + 1].sort())}>{d}</Button>)}</div> : <div className="flex flex-wrap gap-4">{weekdayNames.map((d, i) => <Label key={d} className="flex min-h-11 items-center gap-2"><Checkbox checked={days.includes(i + 1)} onCheckedChange={v => setDays(v === true ? [...days, i + 1].sort() : days.filter(n => n !== i + 1))} />{d}</Label>)}</div>}</fieldset><div className="flex items-center gap-1"><span className="text-sm font-medium">Střídání týdnů</span><PracticeHelp label="Liché/Sudé týdny">{PRACTICE_HELP.parity}</PracticeHelp></div><SearchableSelect value={parity} onValueChange={setParity} label="ISO týdny" options={[{ value: "all", label: "Všechny týdny" }, { value: "even", label: "Sudé týdny" }, { value: "odd", label: "Liché týdny" }]} /></>}
          <Textarea aria-label="Důvod nebo poznámka turnusu" placeholder="Důvod nebo poznámka" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2"><Button className="practice-button-outline" variant="outline" disabled={busy} onClick={() => preview(true)}><CalendarDays className="mr-2 h-4 w-4" />Náhled</Button><Button className="practice-button" disabled={busy} onClick={() => void add("preset")}><Plus className="mr-2 h-4 w-4" />Uložit</Button><Button className="practice-button-outline" variant="outline" disabled={busy} onClick={() => preview(false)}>Kalendář uložené praxe</Button>{teacherLayout && <Button className="practice-button-outline" variant="outline" disabled={busy} onClick={() => { setFormOpen(false); setCalendar([]); }}>Zrušit</Button>}</div>
        </div>}
        {!!calendar.length && <div className="space-y-3">{groupRotationWeeks(calendar).map(w => <div key={w.week} className="border-b border-border pb-3"><h4 className="mb-2 text-sm font-semibold">{w.week} · {w.planned} dnů praxe</h4><div className="grid grid-cols-2 gap-2 sm:grid-cols-7">{w.days.map(d => <div key={d.date} className={`min-w-0 rounded-md border border-border p-2 text-xs ${d.planned ? "bg-primary/10" : "bg-muted"}`}><strong>{d.date.slice(5)}</strong><p className="mt-1 break-words">{d.reason}</p></div>)}</div></div>)}</div>}
        <section><Button variant="link" asChild><Link to={role === "school_admin" || role === "admin" ? "/skola?view=employers" : "/ucitel/digitalni-denik#zamestnavatele"}>Přiřazuje se u zaměstnavatele</Link></Button></section>
      </>}
    </section>
    {(!loading || loaded) && (teacherLayout ? <>
      <details className="practice-card practice-settings-details"><summary><span className="practice-settings-heading"><span className="practice-settings-number">3</span><span className="font-heading text-xl font-semibold">Výjimky</span><PracticeHelp label="Výjimky">{PRACTICE_HELP.exception}</PracticeHelp></span></summary>{exceptionContent}</details>
      <details className="practice-card practice-settings-details"><summary><span className="practice-settings-heading"><span className="practice-settings-number">4</span><span className="font-heading text-xl font-semibold">Uložené záznamy a historie</span></span></summary>{historyContent}</details>
    </> : <><section className="space-y-3"><div className="flex items-center gap-1"><h4 className="font-semibold">Výjimky</h4><PracticeHelp label="Výjimky">{PRACTICE_HELP.exception}</PracticeHelp></div>{exceptionContent}</section><section><h4 className="py-3 font-semibold">Uložené záznamy a historie</h4>{historyContent}</section></>)}
  </section>;
}
