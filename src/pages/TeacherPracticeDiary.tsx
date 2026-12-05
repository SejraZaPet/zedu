import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { practiceFieldLabel, practiceRights } from "@/lib/practice-permissions";
import PracticePeriods from "@/components/school/PracticePeriods";
import PracticeEmployersManager from "@/components/school/PracticeEmployersManager";
import PracticeRotationsManager from "@/components/school/PracticeRotationsManager";
import PracticeReports from "@/components/practice/PracticeReports";
import PracticeReviewQueue from "@/components/practice/PracticeReviewQueue";
import { groupClassFields } from "@/lib/practice-class-fields";

export default function TeacherPracticeDiary() {
  const { access, periods, loading, error, reload } = usePracticeAccess();
  const [classes, setClasses] = useState<{ id: string; name: string; school_id: string | null }[]>([]);
  const [selected, setSelected] = useState("");
  const [namesError, setNamesError] = useState<string | null>(null);
  const [classSchools, setClassSchools] = useState<Record<string, string>>({});
  const [classFields, setClassFields] = useState<Record<string, string[]>>({});
  const [namesLoading, setNamesLoading] = useState(false);
  const ids = [...new Set([...access.managed_class_ids, ...access.attendance_class_ids])];
  const key = ids.join(",");
  useEffect(() => {
    const classIds = key ? key.split(",") : [];
    let cancelled = false;
    setNamesError(null); setClasses([]); setClassSchools({});
    if (!classIds.length) { setNamesLoading(false); return; }
    setNamesLoading(true);
    void (async () => {
      const [result, fields] = await Promise.all([
        supabase.from("classes").select("id,name,school_id").in("id", classIds).order("name"),
        supabase.from("class_practice_fields").select("class_id,school_id,field_key").in("class_id", classIds),
      ]);
      if (cancelled) return;
      if (result.error || fields.error) setNamesError("Podrobnosti tříd se nepodařilo načíst. Obnovte přehled.");
      else setClasses(result.data ?? []);
      if (!fields.error) { setClassSchools(Object.fromEntries((fields.data ?? []).map(f => [f.class_id, f.school_id]))); setClassFields(groupClassFields(fields.data ?? [])); }
      setNamesLoading(false);
    })();
    return () => { cancelled = true; };
  }, [key]);
  const classId = ids.includes(selected) ? selected : ids[0] ?? "";
  const rights = practiceRights(access, classId);
  const schoolId = classSchools[classId] ?? classes.find(c => c.id === classId)?.school_id ?? periods.find(p => p.class_id === classId)?.school_id;
  return <div className="flex min-h-screen flex-col bg-background"><SiteHeader />
    <main className="container mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-28">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><Button variant="ghost" asChild><Link to="/ucitel"><ArrowLeft className="mr-2 h-4 w-4" />Učitelský přehled</Link></Button><Button variant="outline" disabled={loading} onClick={() => void reload()}><RefreshCw className="mr-2 h-4 w-4" />Obnovit</Button></div>
      <h1 className="mb-6 font-heading text-3xl font-bold">Digitální deník</h1>
      {!loading && !error && <section className="mb-6 space-y-3"><h2 className="font-heading text-xl">Moje třídy a obory</h2><div className="flex flex-wrap gap-2">{access.lead_field_keys.map(f => <Badge key={`${f.school_id}-${f.field_key}`} variant="outline">{practiceFieldLabel(f.field_key)}</Badge>)}</div><div className="flex flex-wrap gap-2">{classes.map(c => <Badge key={c.id} variant="outline">{c.name}{classFields[c.id]?.length ? ` · ${classFields[c.id].map(practiceFieldLabel).join(", ")}` : ""}</Badge>)}</div></section>}
      {loading ? <p role="status" className="text-muted-foreground">Načítám oprávnění a období praxe…</p> : error ? <p role="alert" className="text-destructive">{error}</p> : !ids.length ? <p className="text-muted-foreground">Nemáte přístup ke třídám s aktivním modulem Digitální deník.</p> : <div className="space-y-6">
        {namesError && <p role="alert" className="text-sm text-destructive">{namesError}</p>}
        <SearchableSelect value={classId} onValueChange={setSelected} label="Třída deníku" loading={namesLoading} options={ids.map(id => ({ value: id, label: classes.find(c => c.id === id)?.name ?? `Třída ${id.slice(0, 8)}`, subtitle: practiceRights(access, id).manage ? "Správa praxe" : "Docházka" }))} />
        <div className="flex flex-wrap gap-2"><Badge variant="outline">{rights.manage ? "Správa praxe" : "Pouze docházka"}</Badge></div>
        {schoolId ? <PracticePeriods key={`${classId}-${key}`} classId={classId} schoolId={schoolId} periods={periods.filter(p => p.class_id === classId)} editable={rights.manage} onChanged={reload} /> : <p className="text-sm text-muted-foreground">Podrobnosti této třídy nejsou dostupné. Správu období otevře administrátor školy.</p>}
        {schoolId && rights.manage && <PracticeRotationsManager key={`rotations-${classId}`} classId={classId} schoolId={schoolId} periods={periods.filter(p => p.class_id === classId)} />}
      </div>}
      {!loading && !error && classes.length > 0 && <PracticeReports classes={classes} managedIds={access.managed_class_ids} />}
      {!loading && !error && access.managed_class_ids.length > 0 && <PracticeReviewQueue classes={classes.filter(c=>access.managed_class_ids.includes(c.id))} fields={classFields} />}
      {!loading && !error && (access.lead_field_keys.length > 0 || access.leadership_school_ids.length > 0) && <PracticeEmployersManager />}
    </main><SiteFooter /></div>;
}