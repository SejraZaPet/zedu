import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Plus, Save, RefreshCw, Loader2 } from "lucide-react";
import { PRACTICE_FIELDS, isPracticeField, practiceFieldLabel, dateRangeValid, practiceToday } from "@/lib/practice-permissions";
import { practiceError, type PracticePeriodRow, type PracticeRoleRow } from "@/lib/practice-data";
import PracticePeriods from "./PracticePeriods";
import PracticeRotationsManager from "./PracticeRotationsManager";
import PracticeLeadTeacher from "./PracticeLeadTeacher";
type Teacher = { id: string; first_name: string | null; last_name: string | null; email: string | null };
type ClassRow = { id: string; name: string; school_id: string | null };
const teacherName = (t: Teacher) => [t.first_name, t.last_name].filter(Boolean).join(" ") || t.email || "Učitel";

export default function PracticePeopleManager({ schoolId, view = "all" }: { schoolId: string; view?: "all" | "classes" | "leads" | "periods" }) {
  const { user } = useAuth();
  const [data, setData] = useState<{ classes: ClassRow[]; fields: Record<string, string>; periods: PracticePeriodRow[]; roles: PracticeRoleRow[]; teachers: Teacher[] }>({ classes: [], fields: {}, periods: [], roles: [], teachers: [] });
  const [selected, setSelected] = useState("");
  const [field, setField] = useState("");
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
      setData({ classes: classes.data ?? [], fields: Object.fromEntries((fields.data ?? []).map(f => [f.class_id, f.field_key])), periods: periods.data ?? [], roles: roles.data ?? [], teachers: (profiles.data ?? []).filter(p => eligible.has(p.id)) });
    } catch (e) { setError(practiceError(e)); throw e; } finally { setLoading(false); }
  }, [schoolId]);
  useEffect(() => { void load().catch(() => undefined); }, [load]);
  useEffect(() => { setKind(view === "leads" ? "practice_lead" : "class_teacher"); setTarget(""); }, [view]);
  useEffect(() => { setField(data.fields[selected] ?? ""); }, [selected, data.fields]);
  const saveField = async () => {
    if (!user || !selected || !isPracticeField(field)) return;
    setBusy(true); setError(null); setSaved(null);
    try {
      const result = await supabase.from("class_practice_fields").upsert({ class_id: selected, school_id: schoolId, field_key: field, updated_by: user.id }, { onConflict: "class_id" }).select("class_id").single();
      if (result.error) throw new Error("Obor se nepodařilo uložit. Ověřte oprávnění a zkuste to znovu.");
      await load(); setSaved("Obor třídy byl uložen.");
    } catch (e) { setError(practiceError(e)); } finally { setBusy(false); }
  };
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
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{saved && <p role="status" className="text-sm text-muted-foreground">{saved}</p>}
    {view !== "leads" && <section className="space-y-4" aria-labelledby="practice-class-title"><h3 id="practice-class-title" className="font-heading text-lg">{view === "periods" ? "Praxe tříd" : "Obory tříd"}</h3>
      {!data.classes.length ? <p className="text-sm text-muted-foreground">Škola nemá žádné třídy.</p> : <>
        <SearchableSelect value={selected} onValueChange={setSelected} label="Vybrat třídu" options={data.classes.map(c => ({ value: c.id, label: c.name, subtitle: data.fields[c.id] ? practiceFieldLabel(data.fields[c.id]) : "Bez praxe" }))} disabled={busy || loading} />
        {selected && <div className="space-y-5">{view !== "periods" && <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end"><div className="w-full min-w-0 sm:max-w-sm"><Label>Obor třídy</Label><SearchableSelect value={field} onValueChange={setField} label="Obor třídy" options={[...PRACTICE_FIELDS]} disabled={busy || loading} placeholder="Bez praxe – vyberte obor" /></div><Button disabled={busy || !isPracticeField(field) || field === data.fields[selected]} onClick={() => void saveField()}><Save className="mr-2 h-4 w-4" />Uložit obor</Button></div>}
          {data.fields[selected] && (view === "periods" || view === "all") && <PracticePeriods key={selected} classId={selected} schoolId={schoolId} periods={data.periods.filter(p => p.class_id === selected)} editable={!busy && !loading} onChanged={load} />}
          {view === "periods" && !data.fields[selected] && <p className="text-sm text-muted-foreground">Nejprve zvolte obor v části Obory a třídní.</p>}
          {view === "periods" && data.fields[selected] && <PracticeRotationsManager key={`rotations-${selected}`} classId={selected} schoolId={schoolId} periods={data.periods.filter(p => p.class_id === selected)} />}
        </div>}
      </>}
    </section>}
    {view !== "periods" && <><section className="space-y-4 border-t border-border pt-6" aria-labelledby="practice-roles-title"><h3 id="practice-roles-title" className="font-heading text-lg">{view === "leads" ? "Vedoucí OV" : view === "classes" ? "Třídní učitelé" : "Třídní učitelé a Vedoucí OV"}</h3>
      {!data.teachers.length ? <p className="text-sm text-muted-foreground">Ve škole nejsou učitelé, kterým lze přiřadit práva.</p> : <>
        {view === "all" && <SearchableSelect value={kind} onValueChange={v => { if (v === "class_teacher" || v === "practice_lead") { setKind(v); setTarget(""); } }} label="Druh přiřazení" options={[{ value: "class_teacher", label: "Třídní učitel" }, { value: "practice_lead", label: "Vedoucí OV" }]} disabled={busy} />}
        {kind === "practice_lead" ? <div>{user && data.teachers.map(t => <PracticeLeadTeacher key={`${t.id}-${data.roles.map(r=>`${r.id}:${r.valid_to}`).join(",")}`} teacher={t.id} name={teacherName(t)} schoolId={schoolId} actor={user.id} rows={data.roles} onChanged={load} />)}</div> : <>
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
    <p className="text-muted-foreground">{row.valid_from} – {row.valid_to ?? "bez konce"}</p>
    {!row.valid_to && <div className="flex flex-wrap items-end gap-2"><div><Label htmlFor={`role-end-${row.id}`}>Ukončit ke dni</Label><Input id={`role-end-${row.id}`} type="date" value={end} min={row.valid_from} onChange={e => setEnd(e.target.value)} disabled={busy} /></div><Button variant="outline" size="sm" disabled={busy} onClick={() => void close()}>Ukončit přiřazení</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}