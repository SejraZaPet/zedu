import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, RefreshCw, Download, Printer, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { practiceToday } from "@/lib/practice-permissions";
import { isoWeekStart } from "@/lib/practice-rotations";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import { attendanceCellState, attendanceCounts, diaryConfirmationCandidates, loadAttendanceGrid, loadAttendanceRange, nextAttendanceStatus, saveAttendance, type AttendanceCell } from "@/lib/practice-attendance";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { attendancePrintHtml, validateReportRange } from "@/lib/practice-reports";
import PracticePrintPreview from "./PracticePrintPreview";
import { PracticePill, PracticeStat } from "./PracticeVisual";
import { cn } from "@/lib/utils";

const shortDay = (day:string) => new Date(`${day}T12:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
const timeLabel = (value:string|null) => value?.slice(0,5) ?? "";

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
  const [bulk, setBulk] = useState<{scope:"week"|"period";cells:AttendanceCell[]}|null>(null);
  const epoch = useRef(0);
  const days = Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(week), i), "yyyy-MM-dd"));
  const to = days[6];
  const load = useCallback(async () => {
    const ticket = ++epoch.current; setLoading(true); setError(""); setNotice(""); setCells([]); setBulk(null);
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
  const weekCandidates = diaryConfirmationCandidates(cells);
  const prepareBulk = async (scope:"week"|"period") => {
    setError("");setNotice("");
    if(scope==="week"){if(weekCandidates.length)setBulk({scope,cells:weekCandidates});else setNotice("V tomto týdnu nejsou žádné nepotvrzené dny z deníku.");return;}
    setBusy("bulk-prepare");
    try{validateReportRange(exportFrom,exportTo);const candidates=diaryConfirmationCandidates(await loadAttendanceRange(classId,exportFrom,exportTo));if(candidates.length)setBulk({scope,cells:candidates});else setNotice("Ve zvoleném období nejsou žádné nepotvrzené dny z deníku.");}
    catch(e){setError(e instanceof Error?e.message:"Období se nepodařilo načíst.");}finally{setBusy("");}
  };
  const confirmBulk = async () => {
    if(!bulk)return;setBusy("bulk");setError("");setNotice("");let saved=0;
    try{for(const cell of bulk.cells){await saveAttendance(cell,attendanceCellState(cell).status as "P"|"N");saved++;}setBulk(null);setNotice(`Potvrzeno ${saved} dnů docházky z deníku.`);await load();}
    catch(e){setError(`Potvrzeno ${saved} z ${bulk.cells.length} dnů. ${e instanceof Error?e.message:"Další den se nepodařilo uložit."} Obnovte přehled před dalším pokusem.`);setBulk(null);}
    finally{setBusy("");}
  };
  const exportReport = async (pdf: boolean) => {
    setExporting(true); setError(""); setNotice(""); const ticket = epoch.current;
    try {
      validateReportRange(exportFrom, exportTo);
      const rows = await loadAttendanceRange(classId,exportFrom,exportTo);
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
  const renderCell = (student:AttendanceCell, day:string) => {
    const cell = byCell.get(`${student.student_id}:${day}`);
    const state = cell ? attendanceCellState(cell) : null;
    const label = !cell?.planned ? "Bez praxe" : !state?.status ? "Nezapsáno" : state.source === "diary" ? `${state.status} z deníku${state.from&&state.to?`, ${timeLabel(state.from)}–${timeLabel(state.to)}`:state.hours!==null?`, ${state.hours} hodin`:""}` : labels[state.status];
    const className = cn("practice-attendance-cell", state?.source === "diary" ? "practice-attendance-cell--diary" : state?.status ? `practice-attendance-cell--${state.status}` : "practice-attendance-cell--empty");
    const content = state?.source === "diary" ? <span className="flex flex-col items-center justify-center"><strong>{state.status}</strong><small>z deníku</small>{state.from&&state.to?<><small>od {timeLabel(state.from)}</small><small>do {timeLabel(state.to)}</small></>:state.hours!==null&&<small>{state.hours.toLocaleString("cs-CZ")} h</small>}</span> : state?.status ?? "–";
    return cell?.planned && cell.can_write ? <Button variant="ghost" size="icon" className={className} disabled={!!busy} aria-label={`${formatStudentName(student)}, ${day}: ${label}`} title={label} onClick={() => void change(cell)}>{busy === `${cell.student_id}:${day}` ? "…" : content}</Button> : <span title={label} aria-label={label} className={cn(className, "inline-flex items-center justify-center")}>{content}</span>;
  };
  return <section className="practice-card min-w-0 space-y-5" aria-label="Docházka praxe">
    <div className="practice-toolbar"><div><p className="practice-eyebrow">Týdenní přehled</p><h2 className="practice-section-title">Docházka praxe</h2></div><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy} onClick={() => void load()}><RefreshCw />Obnovit docházku</Button></div>
    <div className="practice-actions"><Button className="practice-button-outline" variant="outline" size="icon" aria-label="Předchozí týden" title="Předchozí týden" disabled={!!busy} onClick={() => shift(-1)}><ChevronLeft /></Button><span className="min-w-44 text-center text-sm font-bold">{new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} – {new Date(`${to}T12:00Z`).toLocaleDateString("cs-CZ")}</span><Button className="practice-button-outline" variant="outline" size="icon" aria-label="Následující týden" title="Následující týden" disabled={!!busy} onClick={() => shift(1)}><ChevronRight /></Button><Button variant="ghost" disabled={!!busy} onClick={() => setWeek(isoWeekStart(practiceToday()))}>Tento týden</Button></div>
    <div className="practice-stats"><PracticeStat label="P potvrzeno" tone="ok" value={counts.confirmed.P}/><PracticeStat label="N potvrzeno" tone="back" value={counts.confirmed.N}/><PracticeStat label="O potvrzeno" tone="wait" value={counts.confirmed.O}/><PracticeStat label="P z deníku" value={counts.diary.P}/><PracticeStat label="N z deníku" value={counts.diary.N}/><PracticeStat label="O z deníku" value={counts.diary.O}/></div>
    {cells.length > 0 && !cells.some(c => c.can_write) && <PracticePill>Pouze čtení</PracticePill>}
    <p className="practice-attendance-help">Klikni na políčko a přepni stav: přítomen → nepřítomen → omluven. Ruční záznam vždy překryje údaj z deníku. Odvozují se jen odeslané nebo potvrzené týdny, bez textů, hodnocení a příloh.</p>
    {cells.some(c=>c.can_write)&&<div className="practice-actions"><Button className="practice-button-outline" variant="outline" disabled={!!busy||loading} onClick={()=>void prepareBulk("week")}><CheckCheck/>Potvrdit týden z deníku ({weekCandidates.length})</Button><Button className="practice-button-outline" variant="outline" disabled={!!busy||loading||exporting} onClick={()=>void prepareBulk("period")}><CheckCheck/>Potvrdit období z deníku</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {loading ? <p role="status">Načítám docházku…</p> : !students.length ? <p className="text-muted-foreground">Pro tuto třídu nejsou dostupní žáci praxe.</p> : <>
      <div className="practice-table-wrap practice-attendance-grid"><Table className="min-w-[760px]"><TableHeader><TableRow><TableHead className="sticky left-0 z-10 min-w-44 bg-background">Žák</TableHead>{days.map(day => <TableHead key={day} className="w-24 min-w-24 text-center">{shortDay(day)}</TableHead>)}</TableRow></TableHeader><TableBody>{students.map(student => <TableRow key={student.student_id}><TableCell className="sticky left-0 z-10 max-w-52 whitespace-normal bg-background font-bold">{formatStudentName(student)}</TableCell>{days.map(day => <TableCell key={day} className="text-center">{renderCell(student, day)}</TableCell>)}</TableRow>)}</TableBody></Table></div>
      <div className="practice-attendance-cards">{students.map(student => <article className="practice-student-card" key={student.student_id}><h3 className="font-heading text-base font-bold">{formatStudentName(student)}</h3><div className="practice-student-days">{days.map(day => <div className="practice-student-day" key={day}><span>{shortDay(day)}</span>{renderCell(student, day)}</div>)}</div></article>)}</div>
      <p className="practice-attendance-help"><strong>Legenda:</strong> P = přítomen · N = nepřítomen · O = omluven · čárkované políčko „z deníku“ zatím není potvrzené · – = bez praxe nebo nezapsáno</p>
    </>}
    <div className="flex flex-wrap items-end gap-3 border-t border-border pt-5"><div><Label htmlFor={`attendance-from-${classId}`}>Období od</Label><Input id={`attendance-from-${classId}`} type="date" value={exportFrom} disabled={exporting} onChange={e => setExportFrom(e.target.value)} /></div><div><Label htmlFor={`attendance-to-${classId}`}>Období do</Label><Input id={`attendance-to-${classId}`} type="date" value={exportTo} min={exportFrom} disabled={exporting} onChange={e => setExportTo(e.target.value)} /></div><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(true)}><Download />Export PDF</Button><Button className="practice-button-outline" variant="outline" disabled={loading || !!busy || exporting || !cells.length} onClick={() => void exportReport(false)}><Printer />Tisk</Button>{exporting && <p role="status">Připravuji přehled…</p>}</div>
    <Dialog open={!!bulk} onOpenChange={open=>{if(!open&&!busy)setBulk(null);}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Potvrdit docházku z deníku?</DialogTitle><DialogDescription>Zapíše se {bulk?.cells.length??0} dnů jako ruční docházka P/N. Dny s ručním záznamem se nepřepíší.</DialogDescription></DialogHeader><p className="text-sm">{bulk?.scope==="week"?`Zobrazený týden ${new Date(`${week}T12:00Z`).toLocaleDateString("cs-CZ")} – ${new Date(`${to}T12:00Z`).toLocaleDateString("cs-CZ")}`:`Období ${new Date(`${exportFrom}T12:00Z`).toLocaleDateString("cs-CZ")} – ${new Date(`${exportTo}T12:00Z`).toLocaleDateString("cs-CZ")}`}</p><DialogFooter><Button variant="outline" disabled={!!busy} onClick={()=>setBulk(null)}>Zrušit</Button><Button disabled={!!busy} onClick={()=>void confirmBulk()}>{busy==="bulk"?"Ukládám…":`Potvrdit ${bulk?.cells.length??0} dnů`}</Button></DialogFooter></DialogContent></Dialog>
    <PracticePrintPreview html={preview} onClose={() => setPreview("")} />
  </section>;
}
