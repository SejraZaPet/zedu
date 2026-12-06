import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { practiceToday } from "@/lib/practice-permissions";
import { loadPracticeReviewQueue } from "@/lib/practice-data";
import { pendingPracticeCounts, practiceTeacherTabs, canManagePracticeEmployers } from "@/lib/practice-teacher";
import PracticeLimitedDiary from "@/components/practice/PracticeLimitedDiary";
import PracticeAttendance from "@/components/practice/PracticeAttendance";
import { ArrowLeft, RefreshCw, Building2 } from "lucide-react";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { practiceFieldLabel, practiceRights } from "@/lib/practice-permissions";
import PracticePeriods from "@/components/school/PracticePeriods";
import PracticeRotationsManager from "@/components/school/PracticeRotationsManager";
import PracticeReports from "@/components/practice/PracticeReports";
import PracticeReviewQueue from "@/components/practice/PracticeReviewQueue";
import { groupClassFields } from "@/lib/practice-class-fields";
import { PracticePill } from "@/components/practice/PracticeVisual";

export default function TeacherPracticeDiary() {
  const { user, role } = useAuth();
  const location = useLocation();
  const [tab, setTab] = useState("diary");
  const [homeroomIds, setHomeroomIds] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const { access, periods, loading, error, reload } = usePracticeAccess();
  const [classes, setClasses] = useState<{ id: string; name: string; school_id: string | null }[]>([]);
  const [selected, setSelected] = useState("");
  const [namesError, setNamesError] = useState<string | null>(null);
  const [classSchools, setClassSchools] = useState<Record<string, string>>({});
  const [classFields, setClassFields] = useState<Record<string, string[]>>({});
  const ids = [...new Set([...access.managed_class_ids, ...access.attendance_class_ids])];
  const key = ids.join(",");
  useEffect(() => {
    const classIds = key ? key.split(",") : [];
    let cancelled = false;
    setNamesError(null); setClasses([]); setClassSchools({});
    if (!classIds.length) return;
    void (async () => {
      const [result, fields] = await Promise.all([
        supabase.from("classes").select("id,name,school_id").in("id", classIds).order("name"),
        supabase.from("class_practice_fields").select("class_id,school_id,field_key").in("class_id", classIds),
      ]);
      if (cancelled) return;
      if (result.error || fields.error) setNamesError("Podrobnosti tříd se nepodařilo načíst. Obnovte přehled.");
      else setClasses(result.data ?? []);
      if (!fields.error) { setClassSchools(Object.fromEntries((fields.data ?? []).map(f => [f.class_id, f.school_id]))); setClassFields(groupClassFields(fields.data ?? [])); }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const managedKey = access.managed_class_ids.join(",");
  useEffect(() => {
    let cancelled = false; setCounts({});
    if (!managedKey) return;
    const refresh = () => void loadPracticeReviewQueue(managedKey.split(",")).then(rows => { if (!cancelled) setCounts(pendingPracticeCounts(rows)); }).catch(() => { if (!cancelled) setCounts({}); });
    refresh(); const timer = window.setInterval(refresh, 60000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [managedKey]);
  useEffect(() => {
    let cancelled = false; setHomeroomIds([]);
    if (!user) return;
    void supabase.from("school_staff_roles").select("class_id,valid_from,valid_to").eq("user_id", user.id).eq("role_kind", "class_teacher").then(result => {
      if (!cancelled && !result.error) setHomeroomIds((result.data ?? []).filter(r => r.class_id && r.valid_from <= practiceToday() && (!r.valid_to || r.valid_to >= practiceToday())).flatMap(r => r.class_id ? [r.class_id] : []));
    });
    return () => { cancelled = true; };
  }, [user]);
  const classId = ids.includes(selected) ? selected : ids[0] ?? "";
  const rights = practiceRights(access, classId);
  const schoolId = classSchools[classId] ?? classes.find(c => c.id === classId)?.school_id ?? periods.find(p => p.class_id === classId)?.school_id;
  const tabs = practiceTeacherTabs(access, classId, homeroomIds);
  const selectedClasses = useMemo(() => classes.filter(c => c.id === classId), [classes, classId]);
  const selectedFields = useMemo(() => ({ [classId]: classFields[classId] ?? [] }), [classFields, classId]);
  if (location.hash === "#zamestnavatele" || new URLSearchParams(location.search).get("tab") === "zamestnavatele") return <Navigate to="/ucitel/zamestnavatele" replace />;
  return <div className="practice-visual flex min-h-screen flex-col bg-background"><SiteHeader />
    <main className="container mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-28">
      <div className="practice-toolbar mb-5">
        <Button variant="ghost" asChild><Link to="/ucitel"><ArrowLeft />Učitelský přehled</Link></Button>
        <div className="practice-actions">{canManagePracticeEmployers(role, access) && <Button className="practice-button-outline" variant="outline" asChild><Link to="/ucitel/zamestnavatele"><Building2 />Zaměstnavatelé</Link></Button>}<Button className="practice-button-outline" variant="outline" disabled={loading} onClick={() => void reload()}><RefreshCw />Obnovit</Button></div>
      </div>
      <header className="practice-hero mb-6"><p className="practice-eyebrow">Digitální deník</p><h1 className="practice-title">Deník praxe</h1><p className="mt-2 text-muted-foreground">Přehled praxí, kontrola týdnů a docházka vašich tříd.</p></header>
      {loading ? <p role="status" className="text-muted-foreground">Načítám oprávnění a období praxe…</p> : error ? <p role="alert" className="text-destructive">{error}</p> : !ids.length ? <p className="practice-card text-muted-foreground">Nemáte přístup ke třídám s aktivním modulem Digitální deník.</p> : <div className="space-y-5">
        {namesError && <p role="alert" className="text-sm text-destructive">{namesError}</p>}
        {ids.length > 1 ? <nav aria-label="Třídy deníku" className="practice-class-scroll">{ids.map(id => <Button key={id} className="practice-class-chip" variant="ghost" aria-pressed={id === classId} onClick={() => { setSelected(id); setTab(access.managed_class_ids.includes(id) ? "diary" : "attendance"); }}>{classes.find(c => c.id === id)?.name ?? "Načítám třídu…"}{counts[id] > 0 && <PracticePill tone={id === classId ? "off" : "wait"} className="ml-2" >{counts[id]}</PracticePill>}</Button>)}</nav> : <div><PracticePill tone="off">{classes.find(c => c.id === classId)?.name ?? "Vaše třída"}</PracticePill></div>}
        <div className="flex flex-wrap gap-2">{(classFields[classId] ?? []).map(field => <PracticePill key={field}>{practiceFieldLabel(field)}</PracticePill>)}<PracticePill>{rights.manage ? "Správa praxe" : "Třídní přehled"}</PracticePill></div>
        <Tabs value={tab === "attendance" && !tabs.attendance ? "diary" : tab} onValueChange={setTab}>
          <TabsList className="practice-tabs mb-5"><TabsTrigger value="diary">Deník praxe</TabsTrigger>{tabs.attendance && <TabsTrigger value="attendance">Docházka praxe</TabsTrigger>}</TabsList>
          <TabsContent value="diary" className="space-y-5">
            {rights.manage ? <>
              {schoolId ? <PracticePeriods key={`${classId}-${key}`} classId={classId} schoolId={schoolId} periods={periods.filter(p => p.class_id === classId)} editable onChanged={reload} /> : <p className="practice-card text-sm text-muted-foreground">Podrobnosti této třídy nejsou dostupné. Správu období otevře administrátor školy.</p>}
              {schoolId && <PracticeRotationsManager key={`rotations-${classId}`} classId={classId} schoolId={schoolId} periods={periods.filter(p => p.class_id === classId)} />}
              {selectedClasses.length > 0 && <PracticeReviewQueue key={`queue-${classId}`} classes={selectedClasses} fields={selectedFields} />}
            </> : <PracticeLimitedDiary key={`limited-${classId}`} classId={classId} />}
            {rights.manage && !tabs.attendance && <PracticeAttendance key={`read-attendance-${classId}`} classId={classId} />}
            {selectedClasses.length > 0 && <PracticeReports key={`reports-${classId}`} classes={selectedClasses} managedIds={access.managed_class_ids} />}
          </TabsContent>
          {tabs.attendance && <TabsContent value="attendance"><PracticeAttendance key={`attendance-${classId}`} classId={classId} /></TabsContent>}
        </Tabs>
      </div>}
    </main><SiteFooter /></div>;
}
