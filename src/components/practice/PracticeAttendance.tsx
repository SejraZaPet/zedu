import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, RefreshCw, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { practiceToday } from "@/lib/practice-permissions";
import { isoWeekStart } from "@/lib/practice-rotations";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import { attendanceCounts, loadAttendanceGrid, nextAttendanceStatus, saveAttendance, type AttendanceCell } from "@/lib/practice-attendance";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { attendancePrintHtml, validateReportRange } from "@/lib/practice-reports";
import PracticePrintPreview from "./PracticePrintPreview";

export default function PracticeAttendance({ classId }: { classId: string }) {
  const [week, setWeek] = useState(() => isoWeekStart(practiceToday()));
  const [cells, setCells] = useState<AttendanceCell[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exportFrom, setExportFrom] = useState(() => isoWeekStart(practiceToday()));
  const [exportTo, setExportTo] = useState(practiceToday);
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState("");
  const epoch = useRef(0);
  const days = Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(week), i), "yyyy-MM-dd"));
  const to = days[6];
  const load = useCallback(async () => {
    const ticket = ++epoch.current; setLoading(true); setError(""); setNotice(""); setCells([]);
    try { const rows = await loadAttendanceGrid(classId, week, to); if (ticket === epoch.current) setCells(rows); }
    catch (e) { if (ticket === epoch.current) setError(e instanceof Error ? e.message : "Docházka se nenačetla."); }
    finally { if (ticket === epoch.current) setLoading(false); }
  }, [classId, week, to]);
  useEffect(() => { void load(); return () => { epoch.current++; }; }, [load]);
  const change = async (cell: AttendanceCell) => {
    if (busy || !cell.planned || !cell.can_write) return;
    const key = `${cell.student_id}:${cell.day}`, ticket = epoch.current, status = nextAttendanceStatus(cell.status);
    setBusy(key); setError(""); setNotice("");
    try { await saveAttendance(cell, status); if (ticket === epoch.current) { setCells(rows => rows.map(r => r.student_id === cell.student_id && r.day === cell.day ? { ...r, status } : r)); setNotice(`Docházka uložena: ${formatStudentName(cell)}, ${new Date(`${cell.day}T12:00Z`).toLocaleDateString("cs-CZ")} – ${status}.`); } }
    catch (e) { if (ticket === epoch.current) setError(e instanceof Error ? e.message : "Docházku se nepodařilo uložit."); }
    finally { setBusy(""); }
  };
  const students = [...new Map(cells.map(cell => [cell.student_id, cell])).values()].sort(compareStudents);
  const byCell = new Map(cells.map(c => [`${c.student_id}:${c.day}`, c]));
  const counts = attendanceCounts(cells);
  const labels = { P: "Přítomen", N: "Nepřítomen", O: "Omluven" };
  const shift = (direction: number) => setWeek(format(addDays(parseISO(week), direction * 7), "yyyy-MM-dd"));
  const exportReport = async (pdf: boolean) => {
    setExporting(true); setError(""); setNotice("");
    const ticket = epoch.current;
    try {
      validateReportRange(exportFrom, exportTo);
      const rows: AttendanceCell[] = [];
      // Existing authorized RPC accepts at most 31 days per request.
      for (let start = exportFrom; start <= exportTo;) {
        const end = format(addDays(parseISO(start), 30), "yyyy-MM-dd");
        rows.push(...await loadAttendanceGrid(classId, start, end < exportTo ? end : exportTo));
        start = format(addDays(parseISO(start), 31), "yyyy-MM-dd");
      }
      if (!rows.length) throw new Error("Pro export nejsou dostupní žáci docházky.");
      const schoolId = rows[0].school_id;
      const [school, cls, staff] = await Promise.all([
        supabase.from("schools").select("name").eq("id", schoolId).single(),
        supabase.from("classes").select("name").eq("id", classId).eq("school_id", schoolId).single(),
        supabase.from("school_staff_roles").select("user_id,valid_from,valid_to").eq("class_id", classId).eq("school_id", schoolId).eq("role_kind", "class_teacher"),
      ]);
      if (school.error || cls.error) throw new Error("Hlavičku přehledu se nepodařilo načíst. Zkuste to znovu.");
      const today = practiceToday();
      const teacherId = staff.data?.find(s => s.valid_from <= today && (!s.valid_to || s.valid_to >= today))?.user_id;
      const teacher = teacherId ? await supabase.from("profiles").select("first_name,last_name").eq("id", teacherId).eq("school_id", schoolId).single() : null;
      const html = attendancePrintHtml(rows, { from: exportFrom, to: exportTo }, { school: school.data.name, className: cls.data.name, teacher: teacher?.data ? [teacher.data.first_name, teacher.data.last_name].filter(Boolean).join(" ") : "Údaj není dostupný", generated: new Date().toLocaleString("cs-CZ", { timeZone: "Europe/Prague" }) });
      if (ticket !== epoch.current) return;
      setPreview(html);
      if (pdf) { const { downloadHtmlAsPdf } = await import("@/lib/html-to-pdf"); await downloadHtmlAsPdf({ html, filename: `Bezli-dochazka-${exportFrom}-${exportTo}.pdf`, orientation: "landscape", marginMm: 10 }); setNotice("PDF docházky bylo připraveno ke stažení."); }
    } catch (e) { if (ticket === epoch.current) setError(e instanceof Error ? e.message : "Export se nepodařil. Zkuste to znovu."); }
    finally { setExporting(false); }
  };
  return <section className="min-w-0 space-y-4" aria-label="Docházka praxe">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-heading text-xl">Docházka praxe</h2><Button variant="outline" disabled={loading || !!busy} onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Obnovit docházku</Button></div>
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="icon" aria-label="Předchozí týden" title="Předchozí týden" disabled={!!busy} onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button><span className="min-w-44 text-center text-sm font-medium">{new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} – {new Date(`${to}T12:00Z`).toLocaleDateString("cs-CZ")}</span><Button variant="outline" size="icon" aria-label="Následující týden" title="Následující týden" disabled={!!busy} onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button><Button variant="ghost" disabled={!!busy} onClick={() => setWeek(isoWeekStart(practiceToday()))}>Tento týden</Button></div>
    <div className="flex flex-wrap gap-2"><Badge variant="secondary">Přítomni {counts.P}</Badge><Badge variant="outline">Nepřítomni {counts.N}</Badge><Badge variant="outline">Omluveni {counts.O}</Badge>{cells.length > 0 && !cells.some(c => c.can_write) && <Badge variant="outline">Pouze čtení</Badge>}</div>
    <div className="flex flex-wrap items-end gap-3"><div><Label htmlFor={`attendance-from-${classId}`}>Období od</Label><Input id={`attendance-from-${classId}`} type="date" value={exportFrom} disabled={exporting} onChange={e => setExportFrom(e.target.value)} /></div><div><Label htmlFor={`attendance-to-${classId}`}>Období do</Label><Input id={`attendance-to-${classId}`} type="date" value={exportTo} min={exportFrom} disabled={exporting} onChange={e => setExportTo(e.target.value)} /></div><Button variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(true)}><Download className="mr-2 h-4 w-4" />Export PDF</Button><Button variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(false)}><Printer className="mr-2 h-4 w-4" />Tisk</Button>{exporting && <p role="status">Připravuji přehled…</p>}</div>
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {loading ? <p role="status">Načítám docházku…</p> : !students.length ? <p className="text-muted-foreground">Pro tuto třídu nejsou dostupní žáci praxe.</p> : <div className="max-w-full overflow-x-auto rounded-md border border-border"><Table className="min-w-[600px]"><TableHeader><TableRow><TableHead className="sticky left-0 z-10 min-w-40 bg-background">Žák</TableHead>{days.map(day => <TableHead key={day} className="w-14 min-w-14 text-center">{new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { weekday: "short" })}<br />{new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" })}</TableHead>)}</TableRow></TableHeader><TableBody>{students.map(student => <TableRow key={student.student_id}><TableCell className="sticky left-0 z-10 max-w-48 whitespace-normal bg-background font-medium">{formatStudentName(student)}</TableCell>{days.map(day => {
      const cell = byCell.get(`${student.student_id}:${day}`);
      const status = cell?.planned && (cell.status === "P" || cell.status === "N" || cell.status === "O") ? cell.status : null;
      return <TableCell key={day} className="text-center">{cell?.planned && cell.can_write ? <Button size="icon" variant={status === "P" ? "secondary" : status === "N" ? "destructive" : "outline"} disabled={!!busy} aria-label={`${formatStudentName(student)}, ${day}: ${status ? labels[status] : "Nezapsáno"}`} title={status ? labels[status] : "Nezapsáno"} onClick={() => void change(cell)}>{busy === `${cell.student_id}:${day}` ? "…" : status ?? "–"}</Button> : <span title={cell?.planned ? status ? labels[status] : "Nezapsáno" : "Bez praxe"} className="text-muted-foreground">{status ?? "–"}</span>}</TableCell>;
    })}</TableRow>)}</TableBody></Table></div>}
    <PracticePrintPreview html={preview} onClose={() => setPreview("")} />
  </section>;
}
