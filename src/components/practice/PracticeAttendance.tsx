import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { practiceToday } from "@/lib/practice-permissions";
import { isoWeekStart } from "@/lib/practice-rotations";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import { attendanceCounts, loadAttendanceGrid, nextAttendanceStatus, saveAttendance, type AttendanceCell } from "@/lib/practice-attendance";

export default function PracticeAttendance({ classId }: { classId: string }) {
  const [week, setWeek] = useState(() => isoWeekStart(practiceToday()));
  const [cells, setCells] = useState<AttendanceCell[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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
  return <section className="min-w-0 space-y-4" aria-label="Docházka praxe">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-heading text-xl">Docházka praxe</h2><Button variant="outline" disabled={loading || !!busy} onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Obnovit docházku</Button></div>
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="icon" aria-label="Předchozí týden" title="Předchozí týden" disabled={!!busy} onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button><span className="min-w-44 text-center text-sm font-medium">{new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} – {new Date(`${to}T12:00Z`).toLocaleDateString("cs-CZ")}</span><Button variant="outline" size="icon" aria-label="Následující týden" title="Následující týden" disabled={!!busy} onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button><Button variant="ghost" disabled={!!busy} onClick={() => setWeek(isoWeekStart(practiceToday()))}>Tento týden</Button></div>
    <div className="flex flex-wrap gap-2"><Badge variant="secondary">Přítomni {counts.P}</Badge><Badge variant="outline">Nepřítomni {counts.N}</Badge><Badge variant="outline">Omluveni {counts.O}</Badge>{cells.length > 0 && !cells.some(c => c.can_write) && <Badge variant="outline">Pouze čtení</Badge>}</div>
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {loading ? <p role="status">Načítám docházku…</p> : !students.length ? <p className="text-muted-foreground">Pro tuto třídu nejsou dostupní žáci praxe.</p> : <div className="max-w-full overflow-x-auto rounded-md border border-border"><Table className="min-w-[600px]"><TableHeader><TableRow><TableHead className="sticky left-0 z-10 min-w-40 bg-background">Žák</TableHead>{days.map(day => <TableHead key={day} className="w-14 min-w-14 text-center">{new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { weekday: "short" })}<br />{new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" })}</TableHead>)}</TableRow></TableHeader><TableBody>{students.map(student => <TableRow key={student.student_id}><TableCell className="sticky left-0 z-10 max-w-48 whitespace-normal bg-background font-medium">{formatStudentName(student)}</TableCell>{days.map(day => {
      const cell = byCell.get(`${student.student_id}:${day}`);
      const status = cell?.planned && (cell.status === "P" || cell.status === "N" || cell.status === "O") ? cell.status : null;
      return <TableCell key={day} className="text-center">{cell?.planned && cell.can_write ? <Button size="icon" variant={status === "P" ? "secondary" : status === "N" ? "destructive" : "outline"} disabled={!!busy} aria-label={`${formatStudentName(student)}, ${day}: ${status ? labels[status] : "Nezapsáno"}`} title={status ? labels[status] : "Nezapsáno"} onClick={() => void change(cell)}>{busy === `${cell.student_id}:${day}` ? "…" : status ?? "–"}</Button> : <span title={cell?.planned ? status ? labels[status] : "Nezapsáno" : "Bez praxe"} className="text-muted-foreground">{status ?? "–"}</span>}</TableCell>;
    })}</TableRow>)}</TableBody></Table></div>}
  </section>;
}
