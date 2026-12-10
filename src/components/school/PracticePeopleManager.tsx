import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Plus, RefreshCw, Loader2 } from "lucide-react";
import { PRACTICE_FIELDS, practiceFieldLabel, dateRangeValid, practiceToday } from "@/lib/practice-permissions";
import { practiceError, type PracticePeriodRow, type PracticeRoleRow } from "@/lib/practice-data";
import PracticePeriods from "./PracticePeriods";
import PracticeRotationsManager from "./PracticeRotationsManager";
import PracticeLeadTeacher from "./PracticeLeadTeacher";
import StudentPracticeFields from "@/components/school/StudentPracticeFields";
import PracticeClassFields from "./PracticeClassFields";
import { groupClassFields } from "@/lib/practice-class-fields";
import PracticeHelp, { PRACTICE_HELP } from "./PracticeHelp";
import { czDate } from "@/lib/practice-date-format";
type Teacher = { id: string; first_name: string | null; last_name: string | null; email: string | null };
type ClassRow = { id: string; name: string; school_id: string | null };
const teacherName = (t: Teacher) => [t.first_name, t.last_name].filter(Boolean).join(" ") || t.email || "Učitel";

export default function PracticePeopleManager({ schoolId, view = "all" }: { schoolId: string; view?: "all" | "classes" | "leads" | "periods" }) {
  const { user } = useAuth();
  const [data, setData] = useState<{ classes: ClassRow[]; fields: Record<string, string[]>; periods: PracticePeriodRow[]; roles: PracticeRoleRow[]; teachers: Teacher[] }>({ classes: [], fields: {}, periods: [], roles: [], teachers: [] });
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<"class_teacher" | "practice_lead">("class_teacher");
  const [teacher, setTeacher] = useState("");
  const [target, setTarget] = useState("");
  const [from, setFrom] = useState(practiceToday);
  const [to, setTo] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [classes, fields, periods, roles, profiles] = await Promise.all([
        supabase.from("classes").select("id,name,school_id").eq("school_id", schoolId).order("name"),
        supabase.from("class_practice_fields").select("class_id,field_key").eq("school_id", schoolId),
        supabase.from("class_practice_periods").select("*").eq("school_id", schoolId).order("valid_from", { ascending: false }),
        supabase.from("school_staff_roles").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }),
        supabase.from("profiles").select("id,first_name,last_name,email").eq("school_id", schoolId).order("last_name"),
      ]);
      if ([classes, fields, periods, roles, profiles].some(r => r.error)) throw new Error("Lidi a práva se nepodařilo načíst. Zkuste to znovu.");
      const ids = (profiles.data ?? []).map(p => p.id);
      const roleResult = ids.length ? await supabase.from("user_roles").select("user_id").in("user_id", ids).in("role", ["teacher", "school_admin"]) : { data: [], error: null };
      if (roleResult.error) throw new Error("Seznam oprávněných učitelů se nepodařilo načíst.");
      const eligible = new Set((roleResult.data ?? []).map(r => r.user_id));
      setData({ classes: classes.data ?? [], fields: groupClassFields(fields.data ?? []), periods: periods.data ?? [], roles: roles.data ?? [], teachers: (profiles.data ?? []).filter(p => eligible.has(p.id)) });
    } catch (e) { setError(practiceError(e)); throw e; } finally { setLoading(false); }
  }, [schoolId]);
  useEffect(() => { void load().catch(() => undefined); }, [load]);
  useEffect(() => { setKind(view === "leads" ? "practice_lead" : "class_teacher"); setTarget(""); }, [view]);
  const addRole = async () => {
    if (!user) return;
    setBusy(true); setError(null); setSaved(null);
    try {
      if (!teacher || !target || !dateRangeValid(from, to || null)) throw new Error("Vyberte učitele, třídu nebo obor a platný rozsah dat.");
      const result = await supabase.from("school_staff_roles").insert({ school_id: schoolId, user_id: teacher, role_kind: kind, class_id: kind === "class_teacher" ? target : null, field_key: kind === "practice_lead" ? target : null, valid_from: from, valid_to: to || null, granted_by: user.id }).select("id").single();
      if (result.error) throw new Error(result.error.code === "23505" ? "Toto přiřazení už má otevřenou platnost. Nejprve ukončete původní přiřazení v historii." : "Přiřazení se nepodařilo uložit. Ověřte školu, učitele a platnost.");
      await load(); setSaved("Přiřazení bylo uloženo."); setTeacher("");
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
  const name = (id: string) => { const teacher = data.teachers.find(t => t.id === id); return teacher ? teacherName(teacher) : "Dřívější člen školy"; };
  if (loading && !data.classes.length) return <p role="status" className="py-6 text-muted-foreground">Načítám lidi a práva…</p>;
  return <div className="space-y-8 py-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-heading text-xl">{view === "classes" ? "Obory a třídní" : view === "leads" ? "Vedoucí OV" : view === "periods" ? "Období praxe" : "Lidé a práva"}</h2><Button variant="outline" size="sm" disabled={loading || busy} onClick={() => void load().catch(() => undefined)}><RefreshCw className="mr-2 h-4 w-4" />Obnovit</Button></div>
    {view === "periods" && <p className="text-sm text-muted-foreground">Období zpřístupní žákům deník od–do; dny praxe a turnusy určují, kdy skutečně docházejí na praxi.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{saved && <p role="status" className="text-sm text-muted-foreground">{saved}</p>}
    {view !== "leads" && <section className="space-y-4" aria-labelledby="practice-class-title"><h3 id="practice-class-title" className="font-heading text-lg">{view === "periods" ? "Praxe tříd" : "Obory tříd"}</h3>
      {!data.classes.length ? <p className="text-sm text-muted-foreground">Škola nemá žádné třídy.</p> : <>
        <SearchableSelect value={selected} onValueChange={setSelected} label="Vybrat třídu" options={data.classes.map(c => ({ value: c.id, label: c.name, subtitle: data.fields[c.id]?.length ? data.fields[c.id].map(practiceFieldLabel).join(", ") : "Bez praxe" }))} disabled={busy || loading} />
        {selected && <div className="space-y-5">{view !== "periods" && user && <PracticeClassFields key={`${selected}-${(data.fields[selected] ?? []).join(",")}`} classId={selected} schoolId={schoolId} actor={user.id} current={data.fields[selected] ?? []} onChanged={load} />}
          {view !== "periods" && <StudentPracticeFields key={`spf-${selected}-${(data.fields[selected] ?? []).join(",")}`} classId={selected} schoolId={schoolId} fields={data.fields[selected] ?? []} />}
          {!!data.fields[selected]?.length && !data.periods.some(p => p.class_id === selected) && <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3"><p className="text-sm">Žáci uvidí deník až po nastavení oboru a období praxe.</p><Button type="button" variant="outline" size="sm" onClick={() => { const input = document.getElementById(`period-from-${selected}`); input?.scrollIntoView({ behavior: "smooth", block: "center" }); input?.focus(); }}>Nastavit období praxe</Button></div>}
          {!!data.fields[selected]?.length && <PracticePeriods key={selected} classId={selected} schoolId={schoolId} periods={data.periods.filter(p => p.class_id === selected)} editable={!busy && !loading} onChanged={load} />}
          {view === "periods" && !data.fields[selected]?.length && <p className="text-sm text-muted-foreground">Nejprve zvolte obor v části Obory a třídní.</p>}
          {view === "periods" && !!data.fields[selected]?.length && <PracticeRotationsManager key={`rotations-${selected}`} classId={selected} schoolId={schoolId} periods={data.periods.filter(p => p.class_id === selected)} />}
          {view === "periods" && !!data.fields[selected]?.length && <div className="flex flex-wrap items-center gap-1 border-t border-border pt-4"><h3 className="font-heading text-base">Individuální nastavení žáka</h3><PracticeHelp label="Individuální nastavení žáka">{PRACTICE_HELP.override}</PracticeHelp><p className="w-full text-sm text-muted-foreground">Zařazení či vyloučení žáka z období zde zatím nelze nastavit. Individuální dny docházky nastavíte v části Dny praxe a turnusy → Pro koho.</p></div>}
        </div>}
      </>}
    </section>}
    {view !== "periods" && <><section className="space-y-4 border-t border-border pt-6" aria-labelledby="practice-roles-title"><h3 id="practice-roles-title" className="font-heading text-lg">{view === "leads" ? "Vedoucí OV" : view === "classes" ? "Třídní učitelé" : "Třídní učitelé a Vedoucí OV"}</h3>
      {!data.teachers.length ? <p className="text-sm text-muted-foreground">Ve škole nejsou učitelé, kterým lze přiřadit práva.</p> : <>
        {view === "all" && <SearchableSelect value={kind} onValueChange={v => { if (v === "class_teacher" || v === "practice_lead") { setKind(v); setTarget(""); } }} label="Druh přiřazení" options={[{ value: "class_teacher", label: "Třídní učitel" }, { value: "practice_lead", label: "Vedoucí OV" }]} disabled={busy} />}
        {kind === "practice_lead" ? <div>{user && data.teachers.map(t => <PracticeLeadTeacher key={`${t.id}-${data.roles.map(r=>`${r.id}:${czDate(r.valid_to)}`).join(",")}`} teacher={t.id} name={teacherName(t)} schoolId={schoolId} actor={user.id} rows={data.roles} onChanged={load} />)}</div> : <>
        <div className="grid gap-4 sm:grid-cols-2"><SearchableSelect value={teacher} onValueChange={setTeacher} label="Vybrat učitele" options={data.teachers.map(t => ({ value: t.id, label: teacherName(t) }))} disabled={busy} />
          <SearchableSelect value={target} onValueChange={setTarget} label={kind === "class_teacher" ? "Třída přiřazení" : "Obor Vedoucího OV"} options={kind === "class_teacher" ? data.classes.map(c => ({ value: c.id, label: c.name })) : [...PRACTICE_FIELDS]} disabled={busy} />
          <div className="grid grid-cols-2 gap-3"><div className="min-w-0"><Label htmlFor="role-from">Platnost od</Label><Input id="role-from" type="date" value={from} onChange={e => setFrom(e.target.value)} disabled={busy} /></div><div className="min-w-0"><Label htmlFor="role-to">Platnost do</Label><Input id="role-to" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} disabled={busy} /></div></div>
        </div><Button disabled={busy || !teacher || !target} onClick={() => void addRole()}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Přidat přiřazení</Button>
        </>}
      </>}
    </section>
    <section className="space-y-4 border-t border-border pt-6" aria-labelledby="practice-history-title"><h3 id="practice-history-title" className="font-heading text-lg">Přiřazení a historie</h3>
      {!data.roles.length && <p className="text-sm text-muted-foreground">Zatím žádná přiřazení.</p>}
      {data.roles.filter(r => view === "all" || r.role_kind === (view === "leads" ? "practice_lead" : "class_teacher")).map(r => <RoleHistoryRow key={r.id} row={r} name={name(r.user_id)} target={r.class_id ? data.classes.find(c => c.id === r.class_id)?.name ?? "Dřívější třída" : practiceFieldLabel(r.field_key ?? "")} onChanged={load} />)}
    </section></>}
  </div>;
}
function RoleHistoryRow({ row, name, target, onChanged }: { row: PracticeRoleRow; name: string; target: string; onChanged: () => Promise<unknown> }) {
  const [end, setEnd] = useState(practiceToday);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = async () => {
    setBusy(true); setError(null);
    try {
      if (!dateRangeValid(row.valid_from, end)) throw new Error("Konec nesmí předcházet začátku přiřazení.");
      const result = await supabase.from("school_staff_roles").update({ valid_to: end }).eq("id", row.id).eq("school_id", row.school_id).is("valid_to", null).select("id");
      if (result.error || result.data?.length !== 1) throw new Error("Ukončení selhalo nebo se přiřazení mezitím změnilo. Obnovte přehled.");
      await onChanged();
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
  const today = practiceToday();
  return <div className="space-y-2 border-b border-border pb-4 text-sm">
    <div className="flex flex-wrap gap-2"><strong>{name}</strong><span>{row.role_kind === "class_teacher" ? "Třídní učitel" : "Vedoucí OV"} · {target}</span><Badge variant="outline">{row.valid_from > today ? "Naplánováno" : row.valid_to && row.valid_to < today ? "Ukončeno" : "Aktivní"}</Badge></div>
    <p className="text-muted-foreground">{czDate(row.valid_from)} – {czDate(row.valid_to) ?? "bez konce"}</p>
    {!row.valid_to && <div className="flex flex-wrap items-end gap-2"><div><Label htmlFor={`role-end-${row.id}`}>Ukončit ke dni</Label><Input id={`role-end-${row.id}`} type="date" value={end} min={row.valid_from} onChange={e => setEnd(e.target.value)} disabled={busy} /></div><Button variant="outline" size="sm" disabled={busy} onClick={() => void close()}>Ukončit přiřazení</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}