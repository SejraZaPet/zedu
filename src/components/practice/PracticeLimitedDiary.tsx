import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { practiceToday } from "@/lib/practice-permissions";
import { summarizeLimitedPractice } from "@/lib/practice-teacher";
import { loadClassPracticeRoster, type NamedPracticeRosterRow } from "@/lib/practice-student-names";
import { compareStudents, formatStudentName } from "@/lib/student-name";

export default function PracticeLimitedDiary({ classId }: { classId: string }) {
  const [from, setFrom] = useState(() => `${practiceToday().slice(0, 7)}-01`);
  const [to, setTo] = useState(practiceToday);
  const [rows, setRows] = useState<ReturnType<typeof summarizeLimitedPractice>>([]);
  const [roster, setRoster] = useState<NamedPracticeRosterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false; setLoading(true); setError(""); setRows([]); setRoster([]);
    void (async () => {
      try {
        const [result, names] = await Promise.all([supabase.rpc("practice_diary_attendance", { p_class: classId, p_from: from, p_to: to }), loadClassPracticeRoster(classId)]);
        if (result.error) throw new Error("Stavy týdnů a hodiny se nepodařilo načíst. Zkontrolujte období.");
        if (!cancelled) { setRows(summarizeLimitedPractice(result.data ?? [])); setRoster(names); }
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Přehled se nepodařilo načíst."); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [classId, from, to]);
  const student = (id: string) => roster.find(r => r.student_id === id) ?? { student_id: id };
  const labels: Record<string, string> = { draft: "Rozpracováno", submitted: "Odesláno", returned: "Vráceno k doplnění", confirmed: "Potvrzeno", approved: "Potvrzeno" };
  return <section className="space-y-4" aria-label="Stavy týdnů a hodiny">
    <h2 className="font-heading text-xl">Stavy týdnů a hodiny</h2>
    <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="limited-from">Od</Label><Input id="limited-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div><div><Label htmlFor="limited-to">Do</Label><Input id="limited-to" type="date" value={to} onChange={e => setTo(e.target.value)} /></div></div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p role="status">Načítám přehled…</p> : !rows.length ? <p className="text-muted-foreground">V tomto období nejsou zapsané hodiny.</p> : <div className="divide-y divide-border">{rows.sort((a, b) => compareStudents(student(a.student_id), student(b.student_id))).map(r => <div key={r.student_id} className="space-y-2 py-3"><strong>{formatStudentName(student(r.student_id))}</strong><p>{r.hours.toLocaleString("cs-CZ")} h</p><div className="flex flex-wrap gap-2">{[...r.weeks].sort(([a], [b]) => a.localeCompare(b)).map(([week, status]) => <Badge key={week} variant="outline">Týden od {new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} · {labels[status] ?? "Zapsáno"}</Badge>)}</div></div>)}</div>}
  </section>;
}
