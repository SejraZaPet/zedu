import { Pin as PinnedIcon } from "lucide-react";
import CheatsheetAllowedBadge from "@/components/assignments/CheatsheetAllowedBadge";
import { isPinned } from "@/lib/assignment-kind";
import { isWallPost } from "@/lib/wall-composer";
import { assignmentStatus, assignmentClassProgress } from "@/lib/assignment-status";
import { loadStudentAssignmentAttempts } from "@/lib/student-assignment-attempts";
import { countByKind } from "@/lib/assignment-kind";
import ClassWall from "@/components/class-wall/ClassWall";
import AssignmentKindTabs from "@/components/assignments/AssignmentKindTabs";
import { AssignmentStatusGroups, AssignmentStatusCard } from "@/components/assignments/AssignmentStatusGroups";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams , useSearchParams } from "react-router-dom";
import { markSubjectSeen } from "@/lib/subject-news";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import {
  ArrowLeft,
  BookOpen,
  MapPin,
  Users,
  Calendar as CalendarIcon,
  ClipboardList,
  TrendingUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderOpen,
  Paperclip,
  NotebookPen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AssignmentMaterialsList from "@/components/assignments/AssignmentMaterialsList";
import { LessonListDisclosure, useLessonListDisclosure } from "@/components/lesson/LessonListDisclosure";
import LessonRowBadges, { TODAY_ROW_CLASS } from "@/components/lesson/LessonRowBadges";
import { computeRowBadges, isTodayLesson, isUpcomingLesson } from "@/lib/lesson-row-badges";
import { parseLessonMaterials, splitLessonMaterials, type LessonMaterial } from "@/lib/lesson-content-materials";
import LessonContentList from "@/components/subject-class/LessonContentList";
import { assignmentDescriptionToText } from "@/lib/assignment-description";
import { materialContentLabel } from "@/lib/assignment-content";


import SiteHeader from "@/components/SiteHeader";
import ExamTypeBadge from "@/components/assignments/ExamTypeBadge";
import { planLessons, upcomingForSubject } from "@/lib/planned-assignment";
import PlanPrepareButton from "@/components/assignments/PlanPrepareButton";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { expandScheduleSlots, formatTime } from "@/lib/calendar-utils";
import { fetchStudentScheduleChanges, isLessonNotHeld, mergeStudentScheduleChanges, type StudentChangeRow } from "@/lib/schedule-exception-store";
import {
  getSubjectAbbreviation,
  getSubjectColor,
} from "@/lib/subject-appearance";
import { fetchStudentClassTextbookLinks } from "@/lib/student-class-textbooks";
import {
  fetchStudentLessonPlans,
  planSlotKey,
  type StudentLessonPlan,
} from "@/lib/lesson-plan-student";
import { ensureMyCourseNotebooks } from "@/lib/notebook";
import StudentLessonPlanCard from "@/components/student/StudentLessonPlanCard";
import { latestFeedbackAttempt, type FeedbackAttempt } from "@/lib/assignment-feedback";


interface StudentLessonTopic {
  topic: string | null;
  note?: string | null;
  materials: LessonMaterial[];
}

interface ClassRow {

  id: string;
  name: string;
  school: string;
  field_of_study: string;
  year: number | null;
}

interface ScheduleSlot {
  id: string;
  class_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  week_parity: "every" | "odd" | "even";
  valid_from: string | null;
  valid_to: string | null;
  subject_label: string;
  room: string | null;
  color: string | null;
  abbreviation: string | null;
  textbook_id: string | null;
  textbook_type: string | null;
}

interface AssignmentRow {
  id: string;
  title: string;
  description: string;
  status: string;
  deadline: string | null;
  created_at: string;
  class_id: string | null;
  lesson_id?: string | null;
  worksheet_id?: string | null;
  exam_type?: string | null;
  scheduled_publish_at?: string | null;
  lesson_source?: string | null;
  settings?: any;
}

interface AttemptRow extends FeedbackAttempt {
  id: string;
  assignment_id: string;
  status: string;
  score: number | null;
  max_score: number | null;
  submitted_at: string | null;
  teacher_feedback_text: string | null;
  teacher_feedback_emoji: string | null;
}

const decodeSubject = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AttemptState = "not_submitted" | "submitted" | "graded";

const stateMeta: Record<AttemptState, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  not_submitted: { label: "Neodevzdáno", variant: "outline" },
  submitted: { label: "Odevzdáno", variant: "secondary" },
  graded: { label: "Ohodnoceno", variant: "default" },
};

export default function StudentSubjectClass() {
  const { subjectId = "", classId = "", groupId = "" } = useParams();
  const isGroup = !!groupId;
  const navigate = useNavigate();
  const [mainTab, setMainTab] = useState("past");
  const [, setWallParams] = useSearchParams();
  const showAllAnnouncements = () => { setWallParams((p) => { const n = new URLSearchParams(p); n.set("sekce", "oznameni"); return n; }, { replace: true }); setMainTab("assignments"); };
  const { user, loading: authLoading } = useAuth();
  const { pathname } = useLocation();
  // Otevření předmětu vynuluje jeho počítadlo novinek (jen v tomto zařízení).
  useEffect(() => { if (user?.id) markSubjectSeen(user.id, pathname); }, [user?.id, pathname]);

  const rawSubjectParam = useMemo(() => decodeSubject(subjectId), [subjectId]);
  useEffect(() => { if (user) void ensureMyCourseNotebooks(); }, [user]);
  // Parametr trasy může být název předmětu, ale i jeho UUID (starší odkazy).
  // UUID nejdřív přeložíme na název, aby se neukazovalo jako nadpis stránky.
  const [resolvedLabel, setResolvedLabel] = useState<string | null>(null);
  const subjectLabel = resolvedLabel ?? rawSubjectParam;

  const [klass, setKlass] = useState<ClassRow | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const kindCounts = countByKind(assignments);
  const upcomingHere = useMemo(() => upcomingForSubject(assignments), [assignments]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [extraTextbookId, setExtraTextbookId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lessonTopics, setLessonTopics] = useState<Record<string, StudentLessonTopic>>({});
  const [materialsDate, setMaterialsDate] = useState<string | null>(null);
  const [lessonPlans, setLessonPlans] = useState<StudentLessonPlan[]>([]);
  const [changeRows, setChangeRows] = useState<StudentChangeRow[]>([]);
  /** Plány spárované na hodinu v rozvrhu: klíč „yyyy-MM-dd|HH:mm“. */
  const plansBySlot = useMemo(() => {
    const map: Record<string, StudentLessonPlan[]> = {};
    for (const p of lessonPlans) {
      const key = planSlotKey(p.date, p.time);
      if (key) (map[key] ??= []).push(p);
    }
    return map;
  }, [lessonPlans]);
  /** Plány bez termínu – zobrazí se samostatně. */
  const unpairedPlans = useMemo(
    () => lessonPlans.filter((p) => !planSlotKey(p.date, p.time)),
    [lessonPlans],
  );



  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResolvedLabel(null);

    (async () => {
      // Verify membership – u skupiny předmětu čteme subject_group_members
      if (isGroup) {
        const { data: gm } = await supabase
          .from("subject_group_members")
          .select("group_id")
          .eq("group_id", groupId)
          .eq("student_id", user.id)
          .maybeSingle();
        if (!gm) {
          if (!cancelled) setLoading(false);
          return;
        }
      } else {
        const { data: membership } = await supabase
          .from("class_members")
          .select("class_id")
          .eq("class_id", classId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (!membership) {
          if (!cancelled) {
            setLoading(false);
          }
          return;
        }
      }

      // Spočítej subject_id před dotazem na assignments, ať lze filtrovat úkoly podle předmětu.
      let subjectIdKey: string | null = null;
      if (UUID_RE.test(rawSubjectParam)) {
        subjectIdKey = rawSubjectParam;
      } else {
        const { data: subjRow } = await supabase
          .from("subjects" as any)
          .select("id")
          .ilike("name", rawSubjectParam)
          .maybeSingle();
        subjectIdKey = ((subjRow as any)?.id as string) ?? null;
      }

      let assignQuery = supabase
        .from("assignments")
        .select("id, title, description, status, deadline, created_at, class_id, teacher_id, lesson_id, lesson_source, worksheet_id, exam_type, settings")
        .eq("status", "published");
      assignQuery = isGroup
        ? assignQuery.eq("group_id", groupId)
        : assignQuery.eq("class_id", classId);
      // Starší úkoly bez subject_id ponecháme viditelné, jen nejsou roztříděné.
      if (subjectIdKey)
        assignQuery = assignQuery.or(
          `subject_id.eq.${subjectIdKey},subject_id.is.null`,
        );
      assignQuery = assignQuery.order("created_at", { ascending: false }).order("id", { ascending: true });

      const [classRes, slotsRes, assignRes] = await Promise.all([
        isGroup
          ? supabase
              .from("subject_groups")
              .select("id, name, school_year, textbook_id, textbook_type")
              .eq("id", groupId)
              .maybeSingle()
          : supabase
              .from("classes")
              .select("id, name, school, field_of_study, year")
              .eq("id", classId)
              .maybeSingle(),
        isGroup
          ? supabase
              .from("class_schedule_slots" as any)
              .select("*, subjects(name, color, abbreviation)")
              .eq("group_id", groupId)
          : supabase
              .from("class_schedule_slots" as any)
              .select("*, subjects(name, color, abbreviation)")
              .eq("class_id", classId),
        assignQuery,
      ]);

      if (cancelled) return;

      const headerRow = classRes.data as any;
      setKlass(
        headerRow
          ? isGroup
            ? {
                id: headerRow.id,
                name: headerRow.name,
                school: "",
                field_of_study: "",
                year: null,
              }
            : (headerRow as ClassRow)
          : null,
      );
      const allSlots = ((slotsRes.data as any[]) ?? []) as ScheduleSlot[];

      // Pokud je parametr UUID, dohledáme název předmětu (ze slotu nebo katalogu).
      let label = rawSubjectParam;
      if (UUID_RE.test(rawSubjectParam)) {
        const fromSlot = allSlots.find(
          (s: any) => s.subject_id === rawSubjectParam,
        );
        if (fromSlot?.subject_label) {
          label = fromSlot.subject_label;
        } else {
          const { data: subj } = await supabase
            .from("subjects" as any)
            .select("name")
            .eq("id", rawSubjectParam)
            .maybeSingle();
          if ((subj as any)?.name) label = (subj as any).name;
        }
      }
      if (!cancelled) setResolvedLabel(label);

      const labelKey = label.trim().toLowerCase();
      const filtered = allSlots.filter(
        (s: any) =>
          (s.subject_label || "").trim().toLowerCase() === labelKey ||
          (UUID_RE.test(rawSubjectParam) && s.subject_id === rawSubjectParam),
      );
      setSlots(filtered);

      // Učebnice připojená k předmětu třídy / skupině (nejen do rozvrhu)
      // subjectIdKey bylo spočítáno před dotazem na assignments; případně doplň ze slotů.
      if (!subjectIdKey) {
        subjectIdKey =
          (filtered.find((s: any) => s.subject_id) as any)?.subject_id ?? null;
      }
      if (!subjectIdKey) {
        const { data: subjRow } = await supabase
          .from("subjects" as any)
          .select("id")
          .ilike("name", label)
          .maybeSingle();
        subjectIdKey = ((subjRow as any)?.id as string) ?? null;
      }
      if (isGroup) {
        // U skupiny bereme učebnici z rozvrhu, z propojení skupiny nebo ze samotné skupiny.
        const { data: gLinks } = await supabase
          .from("subject_group_textbooks" as any)
          .select("textbook_id, textbook_type, subject_id")
          .eq("subject_group_id", groupId);
        // Skupina může mít víc učebnic (každá pro jiný předmět) — vyber tu pro tento předmět.
        const gMatch =
          ((gLinks as any[]) ?? []).find(
            (l) => l.textbook_type === "teacher" && subjectIdKey && l.subject_id === subjectIdKey,
          ) ??
          ((gLinks as any[]) ?? []).find((l) => l.textbook_type === "teacher" && !l.subject_id) ??
          ((gLinks as any[]) ?? []).find((l) => l.textbook_type === "teacher") ??
          ((gLinks as any[]) ?? [])[0];
        const fallback =
          (headerRow as any)?.textbook_id && (headerRow as any)?.textbook_type === "teacher"
            ? (headerRow as any).textbook_id
            : null;
        if (!cancelled)
          setExtraTextbookId((gMatch?.textbook_id as string) ?? fallback ?? null);
      } else {
        const links = await fetchStudentClassTextbookLinks(user.id, [classId]);
        const match =
          links.find(
            (l) =>
              l.textbook_type === "teacher" &&
              subjectIdKey &&
              l.subject_id === subjectIdKey,
          ) ??
          links.find((l) => l.textbook_type === "teacher" && l.class_id === classId && !l.subject_id);
        if (!cancelled) setExtraTextbookId(match?.textbook_id ?? null);
      }


      const _assignments = (assignRes.data as AssignmentRow[]) ?? [];
      setAssignments(_assignments);

      if (_assignments.length) {
        const aData = await loadStudentAssignmentAttempts(user.id, _assignments.map((a) => a.id));
        if (!cancelled) setAttempts((aData as AttemptRow[]) ?? []);
      } else {
        setAttempts([]);
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, navigate, classId, groupId, isGroup, rawSubjectParam]);

  const canonicalSubject = (slots[0] as any)?.subjects ?? null;
  const subjectColor = getSubjectColor(slots[0] as any, canonicalSubject, subjectLabel);
  const abbr = getSubjectAbbreviation(slots[0] as any, canonicalSubject, subjectLabel);
  const room = slots[0]?.room || "";
  const linkedTextbookId = useMemo(() => {
    const fromSlot = slots.find((s) => s.textbook_id);
    return fromSlot?.textbook_id ?? extraTextbookId;
  }, [slots, extraTextbookId]);


  // Past + upcoming occurrences (±60 days)
  const now = new Date();
  const past = new Date(now);
  past.setDate(past.getDate() - 60);
  const future = new Date(now);
  future.setDate(future.getDate() + 60);

  // Visible class changes (cancelled/moved) via safe RPC; on error none.
  useEffect(() => {
    if (!user || !slots.length) return;
    let off = false;
    fetchStudentScheduleChanges(past, future).then((rows) => { if (!off) setChangeRows(rows); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, slots]);

  const occurrences = useMemo(() => {
    const events = expandScheduleSlots(slots as any, past, future);
    const merged = mergeStudentScheduleChanges(events, changeRows, { from: past, to: future },
      (f, t) => expandScheduleSlots(slots as any, f, t));
    return merged.sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [slots, changeRows]);

  // Zrušená/přesunutá hodina se nikdy nepočítá mezi „Co jste probrali“.
  const pastLessons = occurrences.filter((e) => e.end < now && !isLessonNotHeld(e)).reverse().slice(0, 200);
  const pastList = useLessonListDisclosure(pastLessons);
  // Nadcházející hodiny: jen nejbližších 30 dní, ať přehled není zahlcený.
  const upcomingLimit = new Date(now);
  upcomingLimit.setDate(upcomingLimit.getDate() + 30);
  const upcomingLessons = occurrences
    .filter((e) => isUpcomingLesson(e, now) && e.start <= upcomingLimit)
    .slice(0, 200);
  const upcomingList = useLessonListDisclosure(upcomingLessons);

  // Témata a materiály k proběhlým hodinám (zapisuje učitel v této Výuce).
  useEffect(() => {
    if (!user || !subjectLabel) return;
    if (isGroup ? !groupId : !classId) return;
    let cancelled = false;
    (async () => {
      let q = supabase
        .from("lesson_topics")
        .select("lesson_date, topic, note, materials")
        .eq("subject", subjectLabel);
      q = isGroup ? q.eq("group_id", groupId) : q.eq("class_id", classId);
      // Zveřejněné plány hodin pro tuhle třídu/skupinu a předmět (učitel zapne „Zobrazit žákům“).
      fetchStudentLessonPlans({
        classId: isGroup ? undefined : classId,
        groupId: isGroup ? groupId : undefined,
        subjectLabel,
      }).then((plans) => {
        if (!cancelled) setLessonPlans(plans);
      });
      const { data } = await q;
      if (cancelled) return;
      const map: Record<string, StudentLessonTopic> = {};
      for (const r of data ?? []) {
        if (map[r.lesson_date]) continue;
        map[r.lesson_date] = {
          topic: r.topic ?? null,
          note: r.note ?? null,
          materials: parseLessonMaterials(r.materials),
        };
      }
      setLessonTopics(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, classId, groupId, isGroup, subjectLabel]);


  // Compute student's own results
  const attemptByAssignment = useMemo(() => {
    const m = new Map<string, AttemptRow>();
    for (const a of attempts) {
      const ex = m.get(a.assignment_id);
      // Prefer submitted/graded over in_progress
      if (!ex || (ex.status === "in_progress" && a.status !== "in_progress")) {
        m.set(a.assignment_id, a);
      }
    }
    return m;
  }, [attempts]);

  function attemptState(a: AssignmentRow): AttemptState {
    const att = attemptByAssignment.get(a.id);
    if (!att || att.status === "in_progress") return "not_submitted";
    if (att.status === "submitted" && att.score == null) return "submitted";
    if (att.score != null) return "graded";
    return "submitted";
  }

  const myStats = useMemo(() => {
    let total = 0;
    let max = 0;
    let submitted = 0;
    let graded = 0;
    for (const a of assignments) {
      const att = attemptByAssignment.get(a.id);
      if (!att) continue;
      if (att.status === "submitted") {
        submitted += 1;
        if (att.score != null && att.max_score) {
          total += att.score;
          max += att.max_score;
          graded += 1;
        }
      }
    }
    return {
      submitted,
      graded,
      total,
      max,
      pct: max > 0 ? Math.round((total / max) * 100) : null,
    };
  }, [assignments, attemptByAssignment]);

  function openTextbook() {
    if (linkedTextbookId) navigate(`/student/ucebnice/${linkedTextbookId}`);
    else navigate("/student/ucebnice");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <main
          className="flex-1 container mx-auto px-4 py-12 max-w-6xl"
          style={{ paddingTop: "calc(70px + 3rem)" }}
        >
          <div className="text-center text-muted-foreground py-20">Načítání…</div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!klass) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <main
          className="flex-1 container mx-auto px-4 py-12 max-w-6xl"
          style={{ paddingTop: "calc(70px + 3rem)" }}
        >
          <Card className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Tato třída pro tebe není dostupná.
            </p>
            <Button className="mt-4" onClick={() => navigate("/student")}>
              Zpět na přehled
            </Button>
          </Card>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main
        className="student-touch flex-1 container mx-auto px-4 py-8 max-w-6xl min-w-0 overflow-x-hidden"
        style={{ paddingTop: "calc(70px + 2rem)" }}
      >
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Zpět
        </Button>

        {/* Header */}
        <Card
          className="overflow-hidden mb-6 border-l-8"
          style={{ borderLeftColor: subjectColor }}
        >
          <div className="p-6 flex flex-col md:flex-row md:items-center gap-4">
            <div
              className="flex items-center justify-center w-16 h-16 rounded-lg text-white text-xl font-bold shrink-0"
              style={{ backgroundColor: subjectColor }}
            >
              {abbr}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-heading text-2xl md:text-3xl font-bold truncate">
                {subjectLabel}
              </h1>
              <div className="flex flex-wrap gap-3 mt-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {klass.name}
                  {klass.year ? ` · ${klass.year}. ročník` : ""}
                </span>
                {room && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {room}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap min-w-0 [&>button]:max-w-full [&>button]:whitespace-normal max-sm:[&>button]:w-full">
              <Button
                variant="outline"
                onClick={() => navigate(`/student/portfolio?subject=${encodeURIComponent(subjectLabel)}`)}
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                Moje portfolio z tohoto předmětu
              </Button>
              {linkedTextbookId && (
                <Button variant="outline" onClick={openTextbook}>
                  <BookOpen className="h-4 w-4 mr-2" />
                  Otevřít učebnici
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() =>
                  navigate(
                    isGroup
                      ? `/student/sesit?skupina=${groupId}&predmet=${encodeURIComponent(subjectLabel)}&nazev=${encodeURIComponent(subjectLabel)}`
                      : `/student/sesit?trida=${classId}&predmet=${encodeURIComponent(subjectLabel)}&nazev=${encodeURIComponent(subjectLabel)}`,
                  )
                }
              >
                <NotebookPen className="h-4 w-4 mr-2" />
                Otevřít sešit
              </Button>

            </div>

          </div>
        </Card>

        {upcomingHere.length > 0 && (
          <section className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="co-nas-ceka">
            <h2 id="co-nas-ceka" className="font-heading text-lg font-semibold mb-3 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-muted-foreground" /> Co nás čeká v tomto předmětu
            </h2>
            <ul className="space-y-2">
              {upcomingHere.map((a) => {
                const lessons = planLessons(a);
                return (
                  <li key={a.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium break-words">{a.title}</span>
                        <ExamTypeBadge examType={a.exam_type} showDefault />
                        <CheatsheetAllowedBadge settings={a.settings} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(a.deadline!), "EEEE d. M. HH:mm", { locale: cs })}
                        {lessons.length > 0 && ` · Uč se: ${lessons.map((l) => l.title).join(", ")}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <PlanPrepareButton lessons={lessons} />
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/student/ulohy/${a.id}`)}>Otevřít</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <Tabs value={mainTab} onValueChange={setMainTab} className="w-full min-w-0">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:inline-flex sm:w-auto [&>button]:min-h-11 [&>button]:whitespace-normal">
            <TabsTrigger value="past">
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Proběhnuté
            </TabsTrigger>
            <TabsTrigger value="upcoming">
              <CalendarIcon className="h-4 w-4 mr-2" />
              Nadcházející
            </TabsTrigger>
            <TabsTrigger value="assignments">
              <ClipboardList className="h-4 w-4 mr-2" />
              Práce ({assignments.length})
            </TabsTrigger>
            <TabsTrigger value="results">
              <TrendingUp className="h-4 w-4 mr-2" />
              Výsledky
            </TabsTrigger>
          </TabsList>

          {/* PAST */}
          <TabsContent value="past" className="mt-4">
            <ClassWall items={assignments as any} openPath={(a) => `/student/ulohy/${a.id}`} onShowAllAnnouncements={showAllAnnouncements} />
            <div className="mt-6" aria-hidden />
            <h2 className="font-semibold mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              Co jste probrali
            </h2>
            {pastLessons.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Zatím žádné proběhnuté hodiny.
              </p>
            ) : (
              <div className={pastList.className}>
                {pastList.visible.map((e) => {
                  const dateKey = format(e.start, "yyyy-MM-dd");
                  const topicRow = lessonTopics[dateKey];
                  const slotPlans = plansBySlot[`${dateKey}|${format(e.start, "HH:mm")}`] ?? [];
                  const badges = computeRowBadges({
                    planMaterials: slotPlans.reduce((n, p) => n + (p.materials?.length ?? 0), 0),
                    planWorksheetIds: slotPlans.flatMap((p) => p.worksheets.map((w) => w.id)),
                    assignments,
                  });
                  return (
                  <Card key={e.id} className="p-3 min-w-0" data-testid="lesson-row">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {format(e.start, "EEE d. M.", { locale: cs })} ·{" "}
                          {formatTime(e.start)}{" "}
                          <LessonRowBadges badges={badges} />
                        </div>
                        {topicRow?.topic && (
                          <div className="text-xs text-muted-foreground whitespace-normal break-words">
                            {topicRow.topic}
                          </div>
                        )}
                        {topicRow?.note && (
                          <div className="text-xs text-muted-foreground whitespace-pre-line break-words" data-testid="past-note">{topicRow.note}</div>
                        )}
                        {e.room && (
                          <div className="text-xs text-muted-foreground truncate">
                            {e.room}
                          </div>
                        )}
                      </div>
                      {!!topicRow?.materials?.length && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-[44px] sm:min-h-0"
                          onClick={() => setMaterialsDate(dateKey)}
                          aria-label="Materiály k hodině"
                        >
                          <Paperclip className="h-3.5 w-3.5 mr-1" />
                          Materiály
                          <span className="ml-1 text-[10px]">{topicRow.materials.length}</span>
                        </Button>
                      )}
                    </div>
                    {user && slotPlans.map((p) => (
                      <StudentLessonPlanCard
                        key={p.id}
                        plan={p}
                        studentId={user.id}
                        subjectLabel={subjectLabel}
                      />
                    ))}
                  </Card>
                  );
                })}

              </div>
            )}
                <LessonListDisclosure {...pastList} />
          </TabsContent>

          {/* UPCOMING */}
          <TabsContent value="upcoming" className="mt-4">
            <h2 className="font-semibold mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Co tě čeká
            </h2>
            {upcomingLessons.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Žádné nadcházející hodiny.
              </p>
            ) : (
              <div className={upcomingList.className}>
                {upcomingList.visible.map((e) => {
                  const slotPlans =
                    plansBySlot[`${format(e.start, "yyyy-MM-dd")}|${format(e.start, "HH:mm")}`] ??
                    [];
                  const dk = format(e.start, "yyyy-MM-dd");
                  const today = isTodayLesson(e, now);
                  const badges = computeRowBadges({
                    topicMaterials: lessonTopics[dk]?.materials?.length ?? 0,
                    planMaterials: slotPlans.reduce((n, p) => n + (p.materials?.length ?? 0), 0),
                    planWorksheetIds: slotPlans.flatMap((p) => p.worksheets.map((w) => w.id)),
                    assignments,
                  });
                  return (
                  <Card
                    key={e.id}
                    className={`p-3 ${today ? TODAY_ROW_CLASS : ""}`}
                    data-testid="lesson-row"
                    data-today={today ? "true" : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {format(e.start, "EEE d. M.", { locale: cs })} ·{" "}
                          {today ? "Dnes · " : ""}
                          <span className={e.scheduleStatus === "cancelled" ? "line-through" : undefined}>
                            {formatTime(e.start)} – {formatTime(e.end)}
                          </span>{" "}
                          {e.scheduleStatus === "cancelled" && <Badge variant="outline">Zrušeno</Badge>}
                          {e.scheduleStatus === "moved_from" && e.movedStart && (
                            <Badge variant="outline">Přesunuto na {format(e.movedStart, "d. M.")} {formatTime(e.movedStart)}</Badge>
                          )}
                          {e.scheduleStatus === "moved_to" && <Badge variant="outline">Přesunuto</Badge>}
                          {!isLessonNotHeld(e) && <LessonRowBadges badges={badges} />}
                        </div>
                        {e.scheduleStatus === "cancelled" && e.publicReason && (
                          <div className="text-xs text-muted-foreground whitespace-normal">Důvod: {e.publicReason}</div>
                        )}
                        {!isLessonNotHeld(e) && lessonTopics[dk]?.topic && (
                          <div className="text-xs text-foreground whitespace-normal break-words" data-testid="upcoming-topic">
                            Téma: {lessonTopics[dk]!.topic}
                          </div>
                        )}
                        {!isLessonNotHeld(e) && lessonTopics[dk]?.note && (
                          <div className="text-xs text-muted-foreground whitespace-pre-line break-words" data-testid="upcoming-note">{lessonTopics[dk]!.note}</div>
                        )}
                        {e.room && (
                          <div className="text-xs text-muted-foreground truncate">
                            {e.room}
                          </div>
                        )}
                      </div>
                      {linkedTextbookId && (
                        <Button size="sm" variant="ghost" onClick={openTextbook}>
                          <BookOpen className="h-3.5 w-3.5 mr-1" />
                          Příprava
                        </Button>
                      )}
                    </div>
                    {user && slotPlans.map((p) => (
                      <StudentLessonPlanCard
                        key={p.id}
                        plan={p}
                        studentId={user.id}
                        subjectLabel={subjectLabel}
                      />
                    ))}
                  </Card>
                  );
                })}
                {user && unpairedPlans.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold mb-2">Plány bez termínu v rozvrhu</h3>
                    {unpairedPlans.map((p) => (
                      <StudentLessonPlanCard
                        key={p.id}
                        plan={p}
                        studentId={user.id}
                        subjectLabel={subjectLabel}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
                <LessonListDisclosure {...upcomingList} />
            {user && unpairedPlans.length > 0 && upcomingLessons.length === 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold mb-2">Plány bez termínu v rozvrhu</h3>
                {unpairedPlans.map((p) => (
                  <StudentLessonPlanCard
                    key={p.id}
                    plan={p}
                    studentId={user.id}
                    subjectLabel={subjectLabel}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* ASSIGNMENTS */}
          <TabsContent value="assignments" className="mt-4">
            <AssignmentKindTabs items={assignments} storageKey={`assignment-section:student:${classId || groupId}`}
              badgeLabel="k odevzdání"
              badge={(k, list) => k === "task" ? list.filter((a) => ["pending", "overdue"].includes(assignmentStatus(a, attempts.filter((t) => t.assignment_id === a.id)).group)).length : 0}
              empty={{ task: "Zatím tu nemáš žádné úkoly.", material: "Zatím tu nejsou žádné materiály.", announcement: "Zatím tu nejsou žádná oznámení." }}
              render={(kind, items) => kind !== "task" ? (
              <ul className="space-y-2" data-testid={`kind-list-${kind}`}>
                {items.map((a) => (
                  <li key={a.id}>
                    <AssignmentStatusCard
                      status={assignmentStatus(a, attempts.filter((attempt) => attempt.assignment_id === a.id))}
                      title={<span>{isPinned(a.settings) && <PinnedIcon className="mr-1 inline h-3.5 w-3.5" aria-label="Připnuto" />}{a.title}</span>}
                      onOpen={() => navigate(`/student/ulohy/${a.id}`)}
                      actions={<Button size="sm" className="assignment-card-action min-h-11 sm:min-h-0 shrink-0" onClick={() => navigate(`/student/ulohy/${a.id}`)}>Otevřít <ExternalLink className="h-3 w-3" /></Button>}
                    >
                      {isWallPost(a.settings) && <Badge variant="secondary">Příspěvek</Badge>}
                      {kind === "material" && materialContentLabel(a) && <p className="text-xs">{materialContentLabel(a)}</p>}
                      {a.description && <p className="text-sm line-clamp-2 break-words">{assignmentDescriptionToText(a.description)}</p>}
                      {a.created_at && <p className="assignment-card-meta text-xs">{format(new Date(a.created_at), "d. M. yyyy", { locale: cs })}</p>}
                    </AssignmentStatusCard>
                  </li>
                ))}
              </ul>
            ) : (
              <AssignmentStatusGroups items={items} storageKey={`assignment-groups:student:${kind}:${classId || groupId}`}
                statusOf={(a) => assignmentStatus(a, attempts.filter((t) => t.assignment_id === a.id))}
                renderItem={(a, status) => <AssignmentStatusCard status={status} title={a.title} onOpen={() => navigate(`/student/ulohy/${a.id}`)}
                  actions={<Button size="sm" className="assignment-card-action" onClick={() => navigate(`/student/ulohy/${a.id}`)}>Otevřít <ExternalLink className="h-3 w-3" /></Button>}>
                  {latestFeedbackAttempt(attempts.filter((t) => t.assignment_id === a.id)) && <Badge variant="secondary">Nová zpětná vazba</Badge>}
                  {a.description && <p className="text-sm line-clamp-2">{assignmentDescriptionToText(a.description)}</p>}
                  <CheatsheetAllowedBadge settings={a.settings} />
                  {a.deadline && <p className="assignment-card-meta text-xs">Termín {format(new Date(a.deadline), "d. M. yyyy HH:mm", { locale: cs })}</p>}
                </AssignmentStatusCard>} />
              )} />
          </TabsContent>

          {/* RESULTS */}
          <TabsContent value="results" className="mt-4 space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Tvůj průměr</div>
                <div className="text-3xl font-bold mt-1">
                  {myStats.pct !== null ? `${myStats.pct} %` : "—"}
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Odevzdáno</div>
                <div className="text-3xl font-bold mt-1 tabular-nums">
                  {myStats.submitted}
                  <span className="text-base text-muted-foreground font-normal">
                    {" "}
                    / {assignments.length}
                  </span>
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Body</div>
                <div className="text-3xl font-bold mt-1 tabular-nums">
                  {myStats.total}
                  {myStats.max > 0 && (
                    <span className="text-base text-muted-foreground font-normal">
                      {" "}
                      / {myStats.max}
                    </span>
                  )}
                </div>
              </Card>
            </div>

            <Card className="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30 text-sm font-medium">
                Tvoje výsledky v jednotlivých úkolech
              </div>
              {assignments.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">
                  Žádné úkoly.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {assignments.map((a) => {
                    const att = attemptByAssignment.get(a.id);
                    const feedback = latestFeedbackAttempt(attempts.filter((t) => t.assignment_id === a.id));
                    const state = attemptState(a);
                    const meta = stateMeta[state];
                    return (
                      <div
                        key={a.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm truncate">{a.title}</div>
                          {feedback?.teacher_feedback_text && (
                            <p className="text-xs text-muted-foreground mt-0.5 whitespace-pre-wrap">
                              Pokus {feedback.attempt_number}: {feedback.teacher_feedback_text}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-sm shrink-0">
                          {feedback?.teacher_feedback_emoji && (
                            <span className="text-base" title="Reakce učitele" aria-label="Reakce učitele">
                              {feedback.teacher_feedback_emoji}
                            </span>
                          )}
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          <span className="font-medium tabular-nums w-20 text-right">
                            {att && att.score != null && att.max_score != null
                              ? `${att.score}/${att.max_score} b`
                              : "—"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <Dialog open={!!materialsDate} onOpenChange={(o) => { if (!o) setMaterialsDate(null); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Materiály k hodině</DialogTitle>
          </DialogHeader>
          {(() => {
            const parts = splitLessonMaterials(materialsDate ? lessonTopics[materialsDate]?.materials ?? [] : []);
            return (
              <div className="space-y-3 min-w-0">
                {parts.basic.length > 0 && <AssignmentMaterialsList materials={parts.basic} title="Materiály k hodině" />}
                <LessonContentList items={parts.content} role="student" />
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
      <SiteFooter />

    </div>
  );
}
