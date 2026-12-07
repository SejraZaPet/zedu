import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, format, parseISO } from "date-fns";
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, RefreshCw, Save, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { practiceFieldLabel, practiceToday } from "@/lib/practice-permissions";
import { generateRotationDays, isoWeekStart } from "@/lib/practice-rotations";
import { diaryEditable, diaryHours, diaryOverlap, DIARY_STATUS } from "@/lib/practice-diary";
import { latestPracticeReview, practiceGradeLabel, reviewOverdue, type PracticeReview } from "@/lib/practice-reviews";
import { practiceReviewInvalidated } from "@/lib/practice-week-return";
import { weekDefaultTimes, diarySubmissionCounts, missingPlannedDiaryDays, practicePresetLabel, practiceWeekdaysLabel, studentDiaryDays, studentDiaryOfferedWeekStarts, studentDiaryWeekStarts, sumDiaryHours } from "@/lib/student-diary-ui";
import { PracticeWeekReviews } from "@/components/practice/PracticeWeekReviews";
import { practiceAttachmentsAvailable, uploadPracticeAttachments } from "@/lib/practice-attachments";
import { loadEmployerEdits } from "@/lib/practice-employer-edits-load";
import { employerEditText, type EmployerEdit } from "@/lib/practice-employer-edits";
import PracticeDayEditor, { type Entry, type SaveDiaryDay } from "@/components/practice/PracticeDayEditor";
import { PracticePill, PracticeStat, type PracticeTone } from "@/components/practice/PracticeVisual";
import PracticeWorkplaceInfoCard from "@/components/practice/PracticeWorkplaceInfo";
import type { PracticeWorkplaceInfo } from "@/lib/practice-workplace-info";

type Week = Tables<"practice_diary_weeks">;
type Placement = Tables<"practice_placements">;
type Preset = Tables<"practice_rotation_presets">;
type Exception = Tables<"practice_rotation_exceptions">;
type Period = Pick<Tables<"class_practice_periods">, "class_id" | "valid_from" | "valid_to" | "default_start_time" | "default_end_time">;
type DiaryClass = { class_id: string; school_id: string; class_name: string };
type DiaryFeedback = Database["public"]["Functions"]["my_practice_diary_feedback"]["Returns"][number];
const dayLabel = (value: string) => new Date(`${value}T12:00Z`).toLocaleDateString("cs-CZ");
const shortDayLabel = (value: string) => new Date(`${value}T12:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
const endLabel = (value: string) => dayLabel(format(addDays(parseISO(value), 4), "yyyy-MM-dd"));
const rangeLabel = (from: string, to: string | null) => `${dayLabel(from)} – ${to ? dayLabel(to) : "bez ukončení"}`;

export default function StudentPracticeDiary() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<DiaryClass[]>([]);
  const [chosen, setChosen] = useState("");
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [employerEdits, setEmployerEdits] = useState<Map<string, EmployerEdit[]>>(new Map());
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [reviews, setReviews] = useState<PracticeReview[]>([]);
  const [feedback, setFeedback] = useState<DiaryFeedback[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [fields, setFields] = useState<{ class_id: string; field_key: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scheduleWarning, setScheduleWarning] = useState("");
  const [workplaceInfo, setWorkplaceInfo] = useState<PracticeWorkplaceInfo | null>(null);
  const [workplaceError, setWorkplaceError] = useState("");
  const [activeWeekStart, setActiveWeekStart] = useState(() => isoWeekStart(practiceToday()));
  const [confirm, setConfirm] = useState<Week | null>(null);
  const [dirtyEditors, setDirtyEditors] = useState<Record<string, boolean>>({});
  const setEditorDirty = useCallback((key: string, dirty: boolean) => {
    setDirtyEditors(current => current[key] === dirty ? current : { ...current, [key]: dirty });
  }, []);

  const loadedOnce = useRef(false);
  const load = useCallback(async () => {
    if (!user) return;
    if (!loadedOnce.current) setLoading(true);
    setError(""); setScheduleWarning("");
    try {
      const classResult = await supabase.rpc("my_practice_diary_classes");
      if (classResult.error) throw new Error("Praxi se nepodařilo načíst. Zkus to znovu.");
      const classRows = classResult.data ?? []; setClasses(classRows);
      const result = await Promise.all([
        supabase.from("practice_diary_weeks").select("*").eq("student_id", user.id).order("week_start", { ascending: false }),
        supabase.from("practice_diary_entries").select("*").eq("student_id", user.id).order("work_date", { ascending: false }).order("time_from"),
        supabase.from("practice_placements").select("*").eq("student_id", user.id).is("ended_at", null),
      ]);
      if (result.some(value => value.error)) throw new Error("Zápisy deníku se nepodařilo načíst. Obnov přehled.");
      const weekRows = result[0].data ?? [];
      setWeeks(weekRows); setEntries(result[1].data ?? []); setPlacements(result[2].data ?? []);
      void loadEmployerEdits((result[1].data ?? []).map(entry => entry.id)).then(setEmployerEdits);
      const ids = weekRows.map(week => week.id);
      const reviewResult = ids.length ? await supabase.from("practice_week_reviews").select("*").in("week_id", ids) : { data: [], error: null };
      if (reviewResult.error) throw new Error("Hodnocení se nepodařilo načíst. Zkus to znovu.");
      setReviews(reviewResult.data ?? []);
      const feedbackResult = await supabase.rpc("my_practice_diary_feedback");
      if (feedbackResult.error) throw new Error("Stav kontroly a vrácení se nepodařilo načíst. Zkus to znovu.");
      setFeedback(feedbackResult.data ?? []);
      const classIds = classRows.map(item => item.class_id);
      if (classIds.length) {
        const optional = await Promise.all([
          supabase.from("practice_rotation_presets").select("*").in("class_id", classIds).is("ended_at", null),
          supabase.from("practice_rotation_exceptions").select("*").in("class_id", classIds).is("ended_at", null),
          supabase.from("class_practice_periods").select("class_id,valid_from,valid_to,default_start_time,default_end_time").in("class_id", classIds),
          supabase.from("class_practice_fields").select("class_id,field_key").in("class_id", classIds),
        ]);
        if (optional.some(value => value.error)) setScheduleWarning("Rozvrh se nepodařilo načíst úplně. Uložené dny zůstávají dostupné; před novým zápisem obnov přehled.");
        setPresets(optional[0].data ?? []); setExceptions(optional[1].data ?? []); setPeriods(optional[2].data ?? []); setFields(optional[3].data ?? []);
      } else { setPresets([]); setExceptions([]); setPeriods([]); setFields([]); }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Načtení selhalo."); }
    finally { loadedOnce.current = true; setLoading(false); }
  }, [user]);
  useEffect(() => { void load(); }, [load]);

  const selected = classes.find(item => item.class_id === chosen) ?? classes[0];
  const today = practiceToday();
  const todayWeek = isoWeekStart(today);
  const visibleWeeks = selected ? weeks.filter(week => week.class_id === selected.class_id) : weeks;
  const classPeriods = selected ? periods.filter(period => period.class_id === selected.class_id) : [];
  const savedWeeks = visibleWeeks.map(week => week.week_start);
  const weekStarts = selected ? studentDiaryOfferedWeekStarts({
    today, savedWeeks, placements,
    schoolId: selected.school_id,
    classId: selected.class_id,
    studentId: user?.id,
    presets, exceptions,
    periods: classPeriods.length ? classPeriods : undefined,
  }) : studentDiaryWeekStarts(savedWeeks);
  const shownWeekStart = weekStarts.includes(activeWeekStart) ? activeWeekStart : weekStarts[0] ?? todayWeek;
  const shownWeek = visibleWeeks.find(week => week.week_start === shownWeekStart);
  const shownEntries = shownWeek ? entries.filter(entry => entry.week_id === shownWeek.id) : [];
  const generatedDays = selected ? generateRotationDays({
    from: shownWeekStart,
    to: format(addDays(parseISO(shownWeekStart), 6), "yyyy-MM-dd"),
    schoolId: selected.school_id,
    classId: selected.class_id,
    studentId: user?.id,
    presets,
    exceptions,
    periods: classPeriods.length ? classPeriods : undefined,
  }) : [];
  const shownDays = studentDiaryDays(generatedDays, shownEntries);
  const plannedDays = generatedDays.filter(day => day.planned);
  const plannedCount = plannedDays.length;
  const recordedCount = new Set(plannedDays.filter(day => shownEntries.some(entry => entry.work_date === day.date)).map(day => day.date)).size;
  const missingDays = missingPlannedDiaryDays(generatedDays, shownEntries);
  const shownHours = sumDiaryHours(shownEntries);
  const defaults = weekDefaultTimes(shownWeekStart, classPeriods, entries);
  const editable = !!selected && (!shownWeek || diaryEditable(shownWeek.status));
  const activePlacement = selected ? placements.find(placement => placement.class_id === selected.class_id && placement.valid_from <= today && placement.valid_to >= today) : undefined;
  const activePreset = selected ? presets.filter(preset => preset.class_id === selected.class_id && !preset.ended_at && preset.valid_from <= today && preset.valid_to >= today && (preset.student_id === null || preset.student_id === user?.id)).sort((a, b) => Number(b.student_id === user?.id) - Number(a.student_id === user?.id))[0] : undefined;
  const activePeriod = selected ? classPeriods.find(period => period.valid_from <= today && (!period.valid_to || period.valid_to >= today)) : undefined;
  const selectedFields = selected ? fields.filter(field => field.class_id === selected.class_id) : [];
  const shownWeekId = shownWeek?.id;
  const shownFeedback = feedback.find(item => item.week_id === shownWeekId);
  const schoolChecked = shownFeedback?.checked === true;

  const selectedClassId = selected?.class_id;
  useEffect(() => {
    let ignore = false;
    if (!selectedClassId) { setWorkplaceInfo(null); setWorkplaceError(""); return; }
    setWorkplaceInfo(null); setWorkplaceError("");
    void supabase.rpc("my_practice_workplace_info", { p_class: selectedClassId }).then(result => {
      if (ignore) return;
      if (result.error) { setWorkplaceError("Pracoviště se nepodařilo načíst. Deník můžeš používat dál, kontakt ověř u Vedoucího OV."); return; }
      setWorkplaceInfo(result.data?.[0] ?? null);
    });
    return () => { ignore = true; };
  }, [selectedClassId, user?.id]);

  const [dayError, setDayError] = useState<{ key: string; message: string } | null>(null);
  const hasDirty = Object.values(dirtyEditors).some(Boolean);
  useEffect(() => {
    if (!hasDirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDirty]);
  const mutate = async (action: () => Promise<void>, success: string, onFail?: (message: string) => void): Promise<boolean> => {
    setBusy(true); setError(""); setNotice("");
    try { await action(); await load(); setNotice(success); return true; }
    catch (caught) { const message = caught instanceof Error ? caught.message : "Uložení selhalo. Zkus to znovu."; setError(message); onFail?.(message); return false; }
    finally { setBusy(false); }
  };
  const saveDay: SaveDiaryDay = input => { const errorKey = `${input.workDate}:${input.entry?.id ?? "new"}`; setDayError(null); return mutate(async () => {
    if (!user || !selected) throw new Error("Nemáš aktivní praxi.");
    diaryHours(input.from, input.to, input.absent);
    const draft = { id: input.entry?.id, work_date: input.workDate, time_from: input.from, time_to: input.to, absent: input.absent };
    if (diaryOverlap(draft, entries)) throw new Error("Časy zápisů se překrývají.");
    const placement = placements.find(item => item.class_id === selected.class_id && item.valid_from <= input.workDate && item.valid_to >= input.workDate);
    if (!placement) throw new Error("Na tento den nemáš přiřazené pracoviště. Obrať se na Vedoucího OV.");
    let week = weeks.find(item => item.week_start === isoWeekStart(input.workDate));
    if (week && (week.class_id !== selected.class_id || week.placement_id !== placement.id)) throw new Error("Týden už je přiřazen jinému pracovišti. Obrať se na Vedoucího OV.");
    if (!week) {
      const id = crypto.randomUUID();
      const inserted = await supabase.from("practice_diary_weeks").insert({ id, school_id: selected.school_id, class_id: selected.class_id, student_id: user.id, placement_id: placement.id, week_start: isoWeekStart(input.workDate) });
      if (inserted.error) throw new Error(inserted.error.message);
      const read = await supabase.from("practice_diary_weeks").select("*").eq("id", id).eq("student_id", user.id).single();
      if (read.error || !read.data) throw new Error("Týden byl uložen, ale nepodařilo se ho načíst. Obnov přehled.");
      week = read.data; setWeeks(current => [read.data, ...current]);
    }
    if (!diaryEditable(week.status)) throw new Error("Týden už je zamčený.");
    const values = { work_date: input.workDate, time_from: input.from, time_to: input.to, description: input.description.trim(), minor_declared: false, absent: input.absent };
    const result = input.entry
      ? await supabase.from("practice_diary_entries").update(values).eq("id", input.entry.id).eq("student_id", user.id).select("id")
      : await supabase.from("practice_diary_entries").insert({ ...values, week_id: week.id, student_id: user.id }).select("id");
    if (result.error || result.data?.length !== 1) throw new Error(result.error?.message ?? "Zápis se nepodařilo uložit.");
    if (!input.absent && input.photos.length) {
      try { await uploadPracticeAttachments(result.data[0].id, input.photos, { existingCount: input.existingCount, onUploaded: input.onPhotoUploaded }); }
      catch { await load(); throw new Error("Den byl uložen, ale všechny fotky se nenahrály. Ověř přílohy dne před opakováním."); }
    }
  }, `Den ${dayLabel(input.workDate)} byl uložen${input.photos.length ? " včetně zpracování fotek" : ""}.`, message => setDayError({ key: errorKey, message })); };

  const saversRef = useRef(new Map<string, () => Promise<boolean | null>>());
  const registerSave = useCallback((key: string, save: (() => Promise<boolean | null>) | null) => { if (save) saversRef.current.set(key, save); else saversRef.current.delete(key); }, []);
  const [weekSaving, setWeekSaving] = useState(false);
  /** Saves changed days one by one through the existing day save; stops at the first failing day (its error shows at that day). Never submits. */
  const saveWeek = async () => {
    if (weekSaving) return;
    setWeekSaving(true);
    let saved = 0;
    try {
      for (const key of [...saversRef.current.keys()].sort()) {
        const run = saversRef.current.get(key); if (!run) continue;
        const ok = await run();
        if (ok === false) { setError(`Uložení se zastavilo u dne ${dayLabel(key.slice(0, 10))}. Oprav ho a ulož týden znovu.`); return; }
        if (ok) saved++;
      }
      setNotice(saved ? `Týden byl uložen (${saved} ${saved === 1 ? "den" : saved < 5 ? "dny" : "dnů"}).` : "Žádné změny k uložení.");
    } finally { setWeekSaving(false); }
  };
  const submit = (week: Week) => mutate(async () => {
    if (!user) return;
    const result = await supabase.from("practice_diary_weeks").update({ status: "submitted" }).eq("id", week.id).eq("student_id", user.id).eq("status", "draft").select("id");
    if (result.error || result.data?.length !== 1) throw new Error(result.error?.message ?? "Týden se mezitím změnil. Obnov přehled.");
    setConfirm(null);
  }, "Týden byl odeslán a zamčen.");

  const studentName = [user?.user_metadata?.first_name, user?.user_metadata?.last_name].filter(Boolean).join(" ");
  const feedbackFor = (week:Week) => feedback.find(item=>item.week_id===week.id);
  const reviewFor = (week:Week) => {const returnedAt=feedbackFor(week)?.returned_at;return latestPracticeReview(reviews.filter(review=>!practiceReviewInvalidated(review.created_at,returnedAt)),week.id);};
  const returnedOpen = (week:Week) => {const state=feedbackFor(week);return !!state?.returned_at&&!state.resubmitted_at;};
  const confirmed = weeks.filter(week => week.status === "confirmed" || !!reviewFor(week) || !!feedbackFor(week)?.portal_confirmed_at).length;
  const waiting = weeks.filter(week => week.status === "submitted" && !reviewFor(week) && !feedbackFor(week)?.portal_confirmed_at).length;
  const returned = weeks.filter(returnedOpen).length;
  const allHours = sumDiaryHours(entries);
  const weekStatus = (week?: Week) => {
    if (!week) return { label: "Nezapsáno", tone: "off" as PracticeTone };
    if (returnedOpen(week)) return { label: "Vráceno k doplnění", tone: "back" as PracticeTone };
    if (reviewFor(week) || feedbackFor(week)?.portal_confirmed_at || week.status === "confirmed") return { label: "Potvrzeno pracovištěm", tone: "ok" as PracticeTone };
    if (week.status === "submitted") return { label: "Čeká na potvrzení", tone: "wait" as PracticeTone };
    return { label: `${DIARY_STATUS[week.status as keyof typeof DIARY_STATUS] ?? "Rozepsáno"} · ${recordedCount} z ${plannedCount || Math.max(recordedCount, 1)} dnů vyplněno`, tone: "off" as PracticeTone };
  };
  const shownStatus = weekStatus(shownWeek);
  const weekNumber = Math.max(1, [...weekStarts].sort().indexOf(shownWeekStart) + 1);
  const submission = diarySubmissionCounts(recordedCount, plannedCount);

  return <div className="practice-visual flex min-h-screen flex-col bg-background"><SiteHeader />
    <main className="container mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-28">
      <div className="practice-toolbar mb-5"><Button variant="ghost" asChild><Link to="/student" onClick={event => { if (hasDirty && !window.confirm("Máš neuložené změny v deníku. Opravdu odejít? Rozepsaný text zůstane uložen jako koncept v tomto prohlížeči.")) event.preventDefault(); }}><ArrowLeft />Můj přehled</Link></Button><Button className="practice-button-outline" variant="outline" disabled={busy || loading} onClick={() => void load()}><RefreshCw />Obnovit</Button></div>
      <header className="practice-hero mb-5"><p className="practice-eyebrow">Můj deník praxe</p><h1 className="practice-title">{studentName || "Deník praxe"}</h1><p className="mt-2 text-muted-foreground">{selected?.class_name ?? "Moje praxe"}{selectedFields.length ? ` · ${selectedFields.map(field => practiceFieldLabel(field.field_key)).join(", ")}` : ""}{activePlacement ? ` · ${workplaceInfo?.workplace_name ?? "Pracoviště přiřazené"}` : ""}</p><div className="mt-3 flex flex-wrap gap-2">{activePreset && <PracticePill tone="off">{practicePresetLabel(activePreset)}</PracticePill>}{activePeriod && <PracticePill tone="off">{rangeLabel(activePeriod.valid_from, activePeriod.valid_to)}</PracticePill>}{!activePeriod && activePlacement && <PracticePill tone="off">Pracoviště {rangeLabel(activePlacement.valid_from, activePlacement.valid_to)}</PracticePill>}<PracticePill tone="off">{allHours.toLocaleString("cs-CZ")} h celkem</PracticePill></div></header>
      {error && <p role="alert" className="mb-4 text-destructive">{error}</p>}{notice && <p role="status" className="mb-4 text-sm text-muted-foreground">{notice}</p>}{scheduleWarning && <p role="alert" className="mb-4 text-sm text-destructive">{scheduleWarning}</p>}{workplaceError && <p role="alert" className="mb-4 text-sm text-destructive">{workplaceError}</p>}
      {loading ? <p role="status">Načítám deník praxe…</p> : <>
        <div className="practice-stats mb-5 sm:grid-cols-5"><PracticeStat label="Týdny praxe" value={weeks.length} /><PracticeStat label="Potvrzeno" tone="ok" value={confirmed} /><PracticeStat label="Čeká" tone="wait" value={waiting} /><PracticeStat label="Vráceno" tone="back" value={returned} /><PracticeStat label="Hodiny celkem" value={allHours.toLocaleString("cs-CZ")} /></div>
        <section className="practice-card mb-5"><p className="practice-eyebrow">Rozvrh praxe</p><h2 className="practice-section-title">{selected?.class_name ?? "Moje praxe"}</h2><div className="mt-3 space-y-2 text-muted-foreground">{activePreset && <p><strong>Režim:</strong> {practicePresetLabel(activePreset)} · {practiceWeekdaysLabel(activePreset)}</p>}{activePlacement && <p><strong>Pracoviště:</strong> {workplaceInfo?.workplace_name ?? "přiřazené"} · {rangeLabel(activePlacement.valid_from, activePlacement.valid_to)}</p>}{activePeriod && <p><strong>Období praxe:</strong> {rangeLabel(activePeriod.valid_from, activePeriod.valid_to)}</p>}{!activePreset && !activePlacement && !activePeriod && <p>Aktuální podrobnosti rozvrhu nejsou dostupné. Uložené zápisy najdeš níže.</p>}</div></section>
        {workplaceInfo && <PracticeWorkplaceInfoCard info={workplaceInfo} />}
        {classes.length > 1 && <div className="practice-card mb-5"><SearchableSelect label="Třída praxe" value={selected?.class_id ?? ""} onValueChange={value => { setChosen(value); setActiveWeekStart(todayWeek); }} options={classes.map(item => ({ value: item.class_id, label: item.class_name }))} /></div>}
        {!classes.length && !weeks.length ? <p className="practice-card text-muted-foreground">Teď nemáš aktivní praxi ani dostupné starší zápisy.</p> : <section className="space-y-5"><div><p className="practice-eyebrow">Moje praxe</p><h2 className="practice-section-title">Týdny praxe</h2></div>
          {weekStarts.length > 0 && (() => { const index = Math.max(0, weekStarts.indexOf(shownWeekStart)); const go = (start: string | undefined) => { if (!start) return; if (hasDirty && !window.confirm("Máš neuložené změny v tomto týdnu. Přejít na jiný týden? Rozepsaný text zůstane jako koncept.")) return; setActiveWeekStart(start); }; return <nav className="flex items-end gap-2" aria-label="Vybrat týden"><Button variant="outline" size="icon" className="practice-button-outline h-12 w-12 shrink-0" aria-label="Předchozí týden" disabled={index >= weekStarts.length - 1} onClick={() => go(weekStarts[index + 1])}><ChevronLeft /></Button><div className="min-w-0 flex-1"><label htmlFor="student-week" className="sr-only">Týden</label><select id="student-week" className="h-12 w-full rounded-md border border-input bg-background px-3 text-base" value={shownWeekStart} onChange={event => go(event.target.value)}>{weekStarts.map((start, i) => { const w = weeks.find(item => item.week_start === start && item.class_id === selected?.class_id); return <option key={start} value={start}>Týden {weekStarts.length - i} · {dayLabel(start)} – {endLabel(start)}{w ? ` · ${weekStatus(w).label}` : ""}</option>; })}</select></div><Button variant="outline" size="icon" className="practice-button-outline h-12 w-12 shrink-0" aria-label="Další týden" disabled={index <= 0} onClick={() => go(weekStarts[index - 1])}><ChevronRight /></Button></nav>; })()}
          {visibleWeeks.some(week => week.status === "submitted" && reviewOverdue(week.submitted_at, !!reviewFor(week)||!!feedbackFor(week)?.portal_confirmed_at)) && <p role="status" className="text-sm text-muted-foreground">Některé týdny čekají na hodnocení déle než 7 dnů. Obrať se na Vedoucího OV.</p>}
          <article className={`practice-week space-y-5 ${shownWeekStart === todayWeek ? "practice-week--active" : ""}`}>
            <div className="practice-toolbar"><div><h3 className="font-heading text-xl font-bold">Týden {weekNumber} · {dayLabel(shownWeekStart)} – {endLabel(shownWeekStart)}</h3><p className="mt-1 text-sm text-muted-foreground"><strong>{shownHours.toLocaleString("cs-CZ")} h</strong>{plannedCount > 0 ? ` · ${recordedCount} z ${plannedCount} dnů vyplněno` : ` · ${recordedCount} zapsaných dnů`}</p></div><div className="flex flex-wrap gap-2"><PracticePill tone={shownStatus.tone}>{shownStatus.label}</PracticePill>{schoolChecked&&<PracticePill tone="ok">Zkontrolováno školou</PracticePill>}</div></div>
            {shownWeek&&returnedOpen(shownWeek)&&<div role="alert" className="practice-return-banner"><strong>Týden byl vrácen k doplnění · {shownFeedback?.return_source==="workplace"?"pracoviště":"škola"}</strong><p>{shownFeedback?.return_reason}</p><p className="text-sm">Uprav jednotlivé dny a poté týden znovu odešli. Původní hodnocení už není platné.</p></div>}
            {!shownDays.length ? <div className="practice-day-row"><PracticePill>Mimo praxi</PracticePill><p className="mt-3 text-sm text-muted-foreground">V tomto týdnu podle dostupného rozvrhu nemáš praxi.</p></div> : <div className="space-y-4">{shownDays.map(day => {
              const dayEntries = shownEntries.filter(entry => entry.work_date === day.date).sort((a, b) => a.time_from.localeCompare(b.time_from));
              const dayHours = sumDiaryHours(dayEntries);
              const editorRows: (Entry | null)[] = dayEntries.length ? dayEntries : [null];
              const dayDirty = editorRows.some(entry => dirtyEditors[`${day.date}:${entry?.id ?? "new"}`]);
              return <section key={day.date} className={`practice-day-row ${!day.planned ? "practice-day-row--outside" : ""} ${dayEntries.some(entry => entry.absent) && !dayDirty ? "practice-day-row--absent" : ""}`} aria-label={shortDayLabel(day.date)}>
                <div className="practice-day-head"><div className="flex flex-wrap items-center gap-2"><span>{shortDayLabel(day.date)}</span>{!day.planned && <PracticePill>Mimo aktuální turnus</PracticePill>}</div><div className="flex flex-wrap items-center gap-2"><span>{dayHours.toLocaleString("cs-CZ")} h</span><PracticePill tone={dayDirty ? "wait" : dayEntries.some(entry => entry.absent) ? "back" : dayEntries.length ? "ok" : "off"}>{dayDirty ? "neuloženo" : dayEntries.some(entry => entry.absent) ? "Nepřítomen" : dayEntries.length ? "zapsáno" : "nezapsáno"}</PracticePill></div></div>
                <div className="mt-4 space-y-5">{editorRows.map(entry => <PracticeDayEditor key={`${day.date}-${entry?.id ?? "new"}-${entry?.updated_at ?? "empty"}`} date={day.date} entry={entry} entries={entries} editable={editable} busy={busy} photosAvailable={practiceAttachmentsAvailable} defaults={defaults} workplaceContact={workplaceInfo?.contact_name && workplaceInfo.contact ? { name: workplaceInfo.contact_name, contact: workplaceInfo.contact } : undefined} onSave={saveDay} onDirtyChange={dirty => setEditorDirty(`${day.date}:${entry?.id ?? "new"}`, dirty)} draftKey={user ? `practice-diary-draft:${user.id}:${day.date}:${entry?.id ?? "new"}` : undefined} saveError={dayError?.key === `${day.date}:${entry?.id ?? "new"}` ? dayError.message : undefined} registerSave={editable ? registerSave : undefined} />)}{editorRows.flatMap(entry => entry ? employerEdits.get(entry.id) ?? [] : []).map((edit, i) => <p key={`edit-${i}`} className="text-sm text-muted-foreground"><PracticePill tone="wait">Upraveno pracovištěm</PracticePill> {employerEditText(edit)}</p>)}</div>
              </section>;
            })}</div>}
            {shownWeek && !editable && <div className="space-y-3"><p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="h-4 w-4" />Tento týden je zamčený.</p>{(shownWeek.status === "confirmed" || !!reviewFor(shownWeek) || !!shownFeedback?.portal_confirmed_at) && <div className="practice-confirmation"><PracticeWeekReviews weekId={shownWeek.id} invalidBefore={shownFeedback?.returned_at}/>{shownFeedback?.portal_confirmed_at&&<div className="mt-3 border-t border-border pt-3"><strong>Hodnocení z portálu: {practiceGradeLabel({grade:shownFeedback.portal_grade,not_graded:shownFeedback.portal_not_graded})}</strong><p>{shownFeedback.portal_evaluation||"Bez slovního hodnocení"}</p><p className="text-sm">Potvrdil/a: {shownFeedback.portal_responsible_name}</p></div>}</div>}</div>}
            {shownFeedback?.invalid_at&&<details className="practice-invalid-review"><summary className="min-h-11 cursor-pointer content-center">Původní hodnocení · neplatné po vrácení</summary><div className="mt-2"><strong>{practiceGradeLabel({grade:shownFeedback.invalid_grade,not_graded:shownFeedback.invalid_not_graded})}</strong><p>{shownFeedback.invalid_evaluation||"Bez slovního hodnocení"}</p><p className="text-sm">Původně potvrdil/a: {shownFeedback.invalid_responsible_name}</p></div></details>}
            <div className={`practice-sticky-actions ${missingDays.length ? "practice-sticky-actions--incomplete" : ""}`}><p className="practice-week-total"><strong>{shownHours.toLocaleString("cs-CZ")} h</strong>{plannedCount > 0 ? ` · ${recordedCount} z ${plannedCount} dnů vyplněno` : " v tomto týdnu"}</p>{editable && shownDays.length > 0 && (() => { const isReturned = !!shownWeek && returnedOpen(shownWeek); return <Button className={hasDirty ? "practice-button" : "practice-button-outline"} variant={hasDirty ? "default" : "outline"} disabled={busy || weekSaving || (isReturned && !hasDirty)} onClick={() => void saveWeek()}><Save />{weekSaving ? "Ukládám…" : isReturned ? "Uložit změny" : "Uložit týden"}</Button>; })()}{shownWeek && diaryEditable(shownWeek.status) && <><Button className="practice-button" disabled={busy || weekSaving || hasDirty || !shownEntries.length || missingDays.length > 0} onClick={() => setConfirm(shownWeek)}><Send />{returnedOpen(shownWeek) ? "Odeslat znovu" : "Odeslat týden pracovišti"}</Button>{hasDirty && <p className="w-full text-sm text-muted-foreground">Před odesláním ulož změny týdne.</p>}{missingDays.length > 0 && <p className="practice-missing-days w-full text-sm text-muted-foreground">Chybí vyplnit: {missingDays.map(day => shortDayLabel(day.date)).join(", ")}</p>}</>}</div>
          </article>
        </section>}
      </>}
      <AlertDialog open={!!confirm} onOpenChange={value => { if (!value && !busy) setConfirm(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Odeslat a zamknout týden?</AlertDialogTitle><AlertDialogDescription>Po odeslání už zápisy nezměníš. Pracoviště týden potvrdí, nebo ti ho vrátí k doplnění.</AlertDialogDescription></AlertDialogHeader><div className="space-y-3"><p className="text-sm font-bold">Vyplněno {submission.recorded} z {submission.planned} plánovaných dnů</p></div><AlertDialogFooter><AlertDialogCancel disabled={busy}>Zrušit</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={event => { event.preventDefault(); if (confirm) void submit(confirm); }}>Odeslat týden</AlertDialogAction></AlertDialogFooter>{error && <p role="alert" className="text-destructive">{error}</p>}</AlertDialogContent></AlertDialog>
    </main><SiteFooter />
  </div>;
}
