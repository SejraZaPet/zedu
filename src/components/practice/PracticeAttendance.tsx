import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, RefreshCw, Download, Printer, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { practiceToday } from "@/lib/practice-permissions";
import { isoWeekStart } from "@/lib/practice-rotations";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import { latestAttendanceWeek, attendanceCellState, attendanceCounts, loadAttendanceGrid, loadAttendanceRange, nextAttendanceStatus, saveAttendance, type AttendanceCell, type AttendanceStatus } from "@/lib/practice-attendance";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { attendancePrintHtml, validateReportRange } from "@/lib/practice-reports";
import PracticePrintPreview from "./PracticePrintPreview";
import { PracticePill, PracticeStat } from "./PracticeVisual";
import { cn } from "@/lib/utils";

const shortDay = (day: string) => new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
const timeLabel = (value: string | null) => value?.slice(0, 5) ?? "";
const shortTime = (value: string) => value.slice(0, 5).replace(/^0/, "");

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
  const [correction, setCorrection] = useState<{ cell: AttendanceCell; status: AttendanceStatus; reason: string } | null>(null);
  const epoch = useRef(0);
  const days = Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(week), i), "yyyy-MM-dd"));
  const to = days[6];
  const load = useCallback(async () => {
    const ticket = ++epoch.current; setLoading(true); setError(""); setNotice(""); setCells([]); setCorrection(null);
    try { const rows = await loadAttendanceGrid(classId, week, to); if (ticket === epoch.current) setCells(rows); }
    catch (e) { if (ticket === epoch.current) setError(e instanceof Error ? e.message : "Docházka se nenačetla."); }
    finally { if (ticket === epoch.current) setLoading(false); }
  }, [classId, week, to]);
  useEffect(() => { void load(); }, [load]);
  const [latestWeek, setLatestWeek] = useState<string | null>(null);
  const jumped = useRef(false);
  useEffect(() => {
    let alive = true; jumped.current = false;
    const today = practiceToday();
    void loadAttendanceRange(classId, format(addDays(parseISO(today), -119), "yyyy-MM-dd"), today).then(rows => {
      if (!alive) return; const latest = latestAttendanceWeek(rows); setLatestWeek(latest);
      if (latest && !jumped.current) { jumped.current = true; setWeek(current => current === isoWeekStart(today) && latest < current ? latest : current); }
    }).catch(() => { if (alive) setLatestWeek(null); });
    return () => { alive = false; };
  }, [classId]);
  const students = [...new Map(cells.map(cell => [cell.student_id, cell])).values()].sort(compareStudents);
  const byCell = new Map(cells.map(c => [`${c.student_id}:${c.day}`, c]));
  const counts = attendanceCounts(cells);
  const labels = { P: "Přítomen", N: "Nepřítomen", O: "Omluven" };
  const shift = (direction: number) => setWeek(format(addDays(parseISO(week), direction * 7), "yyyy-MM-dd"));
  const openCorrection = (cell: AttendanceCell) => {
    const state = attendanceCellState(cell);
    if (busy || !cell.can_write || state.confirmation !== "confirmed") return;
    setCorrection({ cell, status: nextAttendanceStatus(cell.status ?? state.status), reason: "" }); setError(""); setNotice("");
  };
  const saveCorrection = async () => {
    if (!correction || busy) return;
    const { cell, status, reason } = correction; const ticket = epoch.current;
    setBusy(`${cell.student_id}:${cell.day}`); setError(""); setNotice("");
    try {
      await saveAttendance(cell, status, reason);
      if (ticket === epoch.current) {
        setCells(rows => rows.map(row => row.student_id === cell.student_id && row.day === cell.day ? { ...row, status } : row));
        setNotice(`Oprava uložena: ${formatStudentName(cell)}, ${new Date(`${cell.day}T12:00Z`).toLocaleDateString("cs-CZ")} – ${status}.`); setCorrection(null);
      }
    } catch (e) { if (ticket === epoch.current) setError(e instanceof Error ? e.message : "Opravu se nepodařilo uložit."); }
    finally { setBusy(""); }
  };
  const exportReport = async (pdf: boolean) => {
    setExporting(true); setError(""); setNotice(""); const ticket = epoch.current;
    try {
      validateReportRange(exportFrom, exportTo);
      const rows = await loadAttendanceRange(classId, exportFrom, exportTo);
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
  const renderCell = (student: AttendanceCell, day: string) => {
    const cell = byCell.get(`${student.student_id}:${day}`);
    const state = cell ? attendanceCellState(cell) : null;
    const pending = state?.confirmation === "pending";
    const label = !cell?.planned ? "Bez praxe" : !state?.status ? "Bez zápisu" : state.source === "manual" ? `Oprava: ${labels[state.status]}` : pending ? `${state.status} – čeká na potvrzení pracoviště${state.from && state.to ? `, orientačně ${timeLabel(state.from)}–${timeLabel(state.to)}` : ""}` : `${state.status} potvrzeno${state.from && state.to ? `, ${timeLabel(state.from)}–${timeLabel(state.to)}` : ""}`;
    const manual = state?.source === "manual";
    const tone = !cell?.planned || !state?.status ? "empty" : state.status;
    const className = cn("practice-attendance-cell", `practice-attendance-cell--${tone}`, pending && "practice-attendance-cell--pending", manual && "practice-attendance-cell--manual");
    const caption = !cell?.planned || !state?.status ? "–" : pending ? "čeká" : state.status === "N" ? "nepřítomen" : state.status === "O" ? "omluven" : state.from && state.to ? `${shortTime(state.from)}–${shortTime(state.to)}` : state.hours !== null ? `${state.hours.toLocaleString("cs-CZ")} h` : "";
    const tip = manual ? `Opraveno školou: ${labels[state!.status!]}` : label;
    const content = <><strong className="practice-attendance-letter">{state?.status ?? "–"}</strong>{state?.status && <small className="practice-attendance-caption">{caption}</small>}{manual && <Pencil aria-hidden="true" className="practice-attendance-pencil" />}</>;
    const key = `${student.student_id}:${day}`;
    return cell?.planned && cell.can_write && state?.confirmation === "confirmed" ? <Button variant="ghost" className={cn(className, "h-16 w-[88px] min-w-[88px] p-1 hover:opacity-90")} disabled={!!busy} aria-label={`${formatStudentName(student)}, ${day}: ${label}`} title={`${tip}. Opravit s uvedením důvodu.`} onClick={() => openCorrection(cell)}>{busy === key ? "…" : content}</Button> : <span title={tip} aria-label={tip} className={className}>{content}</span>;
  };
  return <section className="practice-card min-w-0 space-y-5" aria-label="Docházka praxe">
    <div className="practice-toolbar"><div><p className="practice-eyebrow">Týdenní přehled</p><h2 className="practice-section-title">Docházka praxe</h2></div><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy} onClick={() => void load()}><RefreshCw />Obnovit docházku</Button></div>
    <div className="practice-actions"><Button className="practice-button-outline" variant="outline" size="icon" aria-label="Předchozí týden" title="Předchozí týden" disabled={!!busy} onClick={() => shift(-1)}><ChevronLeft /></Button><span className="min-w-44 text-center text-sm font-bold">{new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} – {new Date(`${to}T12:00Z`).toLocaleDateString("cs-CZ")}</span><Button className="practice-button-outline" variant="outline" size="icon" aria-label="Následující týden" title="Následující týden" disabled={!!busy} onClick={() => shift(1)}><ChevronRight /></Button><Button variant="ghost" className="min-h-11" disabled={!!busy} onClick={() => setWeek(isoWeekStart(practiceToday()))}>Tento týden</Button>{latestWeek && latestWeek !== week && <Button variant="outline" className="practice-button-outline min-h-11" disabled={!!busy} onClick={() => setWeek(latestWeek)}>Přejít na poslední týden se zápisem</Button>}</div>
    <div className="practice-stats"><PracticeStat label="P potvrzeno" tone="ok" value={counts.confirmed.P} /><PracticeStat label="N potvrzeno" tone="back" value={counts.confirmed.N} /><PracticeStat label="O potvrzeno" tone="wait" value={counts.confirmed.O} /><PracticeStat label="P čeká" value={counts.pending.P} /><PracticeStat label="N čeká" value={counts.pending.N} /></div>
    {cells.length > 0 && !cells.some(c => c.can_write) && <PracticePill>Pouze čtení</PracticePill>}
    <p className="practice-attendance-help">Docházka vychází z deníku potvrzeného pracovištěm. Čekající hodiny jsou pouze orientační a nezapočítávají se. Bez textů, hodnocení a příloh.{cells.some(c => c.can_write) ? " Vedoucí oboru, vedení a admin mohou opravit potvrzený den pouze s uvedením důvodu." : ""}</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {loading ? <p role="status">Načítám docházku…</p> : !students.length ? <p className="text-muted-foreground">V tomto týdnu nejsou ve třídě žáci s plánovanou praxí.{latestWeek && latestWeek !== week ? " Použijte tlačítko „Přejít na poslední týden se zápisem“." : ""}</p> : <>
      <div className="practice-table-wrap practice-attendance-grid"><Table className="min-w-[760px]"><TableHeader><TableRow><TableHead className="sticky left-0 z-10 min-w-44 bg-background">Žák</TableHead>{days.map(day => <TableHead key={day} className="min-w-[96px] text-center">{shortDay(day)}</TableHead>)}</TableRow></TableHeader><TableBody>{students.map(student => <TableRow key={student.student_id}><TableCell className="sticky left-0 z-10 max-w-52 whitespace-normal bg-background font-bold">{formatStudentName(student)}</TableCell>{days.map(day => <TableCell key={day} className="text-center">{renderCell(student, day)}</TableCell>)}</TableRow>)}</TableBody></Table></div>
      <div className="practice-attendance-cards">{students.map(student => <article className="practice-student-card" key={student.student_id}><h3 className="font-heading text-base font-bold">{formatStudentName(student)}</h3><div className="practice-student-days">{days.map(day => <div className="practice-student-day" key={day}><span>{shortDay(day)}</span>{renderCell(student, day)}</div>)}</div></article>)}</div>
      <div className="practice-attendance-legend" aria-label="Legenda docházky"><strong>Legenda:</strong>{([["P","P","potvrzeno P (přítomen)"],["N","N","potvrzeno N (nepřítomen)"],["P practice-attendance-cell--pending","P","čeká na potvrzení pracoviště (hodiny orientační)"],["P practice-attendance-cell--manual","P","ruční oprava školou"],["empty","–","bez praxe nebo bez zápisu"]] as const).map(([cls,letter,text])=><span key={text} className="practice-attendance-legend-item"><span aria-hidden="true" className={`practice-attendance-swatch practice-attendance-cell--${cls}`}>{letter}</span>{text}</span>)}<span className="practice-attendance-legend-item">O = omluvená oprava</span></div>
    </>}
    <div className="flex flex-wrap items-end gap-3 border-t border-border pt-5"><div><Label htmlFor={`attendance-from-${classId}`}>Období od</Label><Input id={`attendance-from-${classId}`} type="date" value={exportFrom} disabled={exporting} onChange={e => setExportFrom(e.target.value)} /></div><div><Label htmlFor={`attendance-to-${classId}`}>Období do</Label><Input id={`attendance-to-${classId}`} type="date" value={exportTo} min={exportFrom} disabled={exporting} onChange={e => setExportTo(e.target.value)} /></div><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(true)}><Download />Export PDF</Button><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(false)}><Printer />Tisk</Button>{exporting && <p role="status">Připravuji přehled…</p>}</div>
    <Dialog open={!!correction} onOpenChange={open => { if (!open && !busy) setCorrection(null); }}><DialogContent><DialogHeader><DialogTitle>Opravit potvrzený den</DialogTitle><DialogDescription>Nový stav: <strong>{correction?.status}</strong>. Ruční oprava překryje údaj z deníku; důvod se uloží spolu s opravou.</DialogDescription></DialogHeader><div><Label htmlFor="attendance-correction-reason">Krátký důvod opravy</Label><Input id="attendance-correction-reason" value={correction?.reason ?? ""} maxLength={500} disabled={!!busy} onChange={e => setCorrection(current => current ? { ...current, reason: e.target.value } : current)} placeholder="Například oprava po ověření s pracovištěm" /></div><DialogFooter><Button variant="outline" disabled={!!busy} onClick={() => setCorrection(null)}>Zrušit</Button><Button disabled={!!busy || (correction?.reason.trim().length ?? 0) < 3} onClick={() => void saveCorrection()}>{busy ? "Ukládám…" : "Uložit opravu"}</Button></DialogFooter></DialogContent></Dialog>
    <PracticePrintPreview html={preview} onClose={() => setPreview("")} />
  </section>;
}
