import { worksheetItemLabelNumbered } from "@/lib/worksheet-item-label";
import { compareStudents, formatStudentName } from "@/lib/student-name";
import { submittableOnly } from "@/lib/assignment-kind";
import { effectiveRecipients, fetchRecipientsMap } from "@/lib/assignment-recipients";
import { useEffect, useMemo, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ClassResultsManager from "@/components/admin/ClassResultsManager";
import TeacherEvaluationPanel from "@/components/teacher/TeacherEvaluationPanel";
import AssignmentDetailDialog, { type AssignmentDetailAssignment } from "@/components/admin/AssignmentDetailDialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ALL_SCOPE, parseScope, groupsFullyInClass, filterAssignments,
  assignmentInScope, courseSubjectOptions, keepSubject, statusCounts, ALL_STATUS, type CourseSubjectSource,
} from "@/lib/results-filters";
import AssignmentListFilters, { readAssignmentFilter, saveAssignmentFilter } from "@/components/assignments/AssignmentListFilters";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  Activity, BarChart3, Clock, AlertTriangle, Users, CheckCircle2, FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadCSV } from "@/lib/csv-export";
import { BrandGradientBar } from "@/components/charts/BrandGradientBar";
import { bestAttemptsBy } from "@/lib/best-results";
import { splitStrengthsWeaknesses, summarizePerformance } from "@/lib/strengths-weaknesses";
import { fetchLessonActivities } from "@/lib/lesson-activity-index";
import { resultRatio } from "@/lib/best-results";
import { isWorksheetAnswerCorrect, SCORABLE_WORKSHEET_TYPES } from "@/components/admin/AssignmentDifficultyStats";

type ClassOpt = { id: string; name: string };
type GroupOpt = { id: string; name: string; subject: string | null; subjectId: string | null };
type Attempt = {
  id: string;
  assignment_id: string;
  student_id: string;
  status: string;
  score: number | null;
  max_score: number | null;
  started_at: string;
  submitted_at: string | null;
  answers: Record<string, any>;
  attempt_number?: number | null;
};
type Assignment = {
  id: string;
  title: string;
  class_id: string | null;
  group_id?: string | null;
  subject_id?: string | null;
  activity_data: any[];
  lesson_plan_id: string | null;
  subject?: string | null;
  status?: string | null;
  scheduled_publish_at?: string | null;
  lesson_id?: string | null;
  lesson_source?: string | null;
  worksheet_id?: string | null;
};

const ALL = ALL_SCOPE;

const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

const TeacherResults = () => {
  const { toast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [groups, setGroups] = useState<GroupOpt[]>([]);
  const [courseSubjects, setCourseSubjects] = useState<CourseSubjectSource[]>([]);
  const [groupMembers, setGroupMembers] = useState<{ group_id: string; student_id: string }[]>([]);
  const [classFilter, setClassFilter] = useState<string>(() => readAssignmentFilter("scope", ALL));
  const [subjectFilter, setSubjectFilter] = useState<string>(() => readAssignmentFilter("subject", ALL));
  const [statusFilter, setStatusFilter] = useState<string>(() => readAssignmentFilter("status", ALL_STATUS));

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [classMembers, setClassMembers] = useState<{ class_id: string; user_id: string }[]>([]);
  const [recipientsMap, setRecipientsMap] = useState<Record<string, string[]>>({});
  const [profiles, setProfiles] = useState<Record<string, { first_name: string; last_name: string }>>({});
  const [detailAssignment, setDetailAssignment] = useState<AssignmentDetailAssignment | null>(null);
  const [richStrengthRows, setRichStrengthRows] = useState<ReturnType<typeof summarizePerformance>[]>([]);

  // Initial load
  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      const uid = session.user.id;
      setUserId(uid);

      // Teacher's classes
      const { data: ct } = await supabase
        .from("class_teachers")
        .select("class_id, classes:class_id(id, name)")
        .eq("user_id", uid);
      const classOpts: ClassOpt[] = ((ct ?? []) as any[])
        .map((r) => r.classes)
        .filter(Boolean)
        .map((c: any) => ({ id: c.id, name: c.name }));
      setClasses(classOpts);

      // Teacher's assignments + lesson plan subject
      const { data: asg } = await supabase
        .from("assignments")
        .select("id, title, class_id, group_id, subject_id, activity_data, lesson_plan_id, lesson_id, lesson_source, worksheet_id, status, scheduled_publish_at, settings")
        .eq("teacher_id", uid);
      // Materiály a oznámení se neodevzdávají – do výsledků nepatří.
      const asgRows = submittableOnly((asg ?? []) as any[]);

      // Názvy předmětů z katalogu (assignments.subject_id), záloha lesson_plans.subject.
      const subjIds = [...new Set(asgRows.map((a) => a.subject_id).filter(Boolean))];
      const subjName: Record<string, string> = {};
      if (subjIds.length > 0) {
        const { data: sj } = await supabase.from("subjects").select("id, name").in("id", subjIds);
        for (const r of (sj ?? []) as any[]) subjName[r.id] = r.name;
      }

      // Skupiny: vlastní nearchivované + skupiny, kterým učitelka zadala úkol.
      const asgGroupIds = [...new Set(asgRows.map((a) => a.group_id).filter(Boolean))] as string[];
      const { data: ownGroups } = await supabase
        .from("subject_groups")
        .select("id, name, archived, subject_id, subjects(name)")
        .eq("created_by", uid)
        .eq("archived", false);
      const missing = asgGroupIds.filter((id) => !((ownGroups ?? []) as any[]).some((g) => g.id === id));
      const { data: extraGroups } = missing.length
        ? await supabase.from("subject_groups").select("id, name, archived, subject_id, subjects(name)").in("id", missing).eq("archived", false)
        : { data: [] as any[] };
      const groupOpts: GroupOpt[] = [...((ownGroups ?? []) as any[]), ...((extraGroups ?? []) as any[])]
        .map((g) => ({ id: g.id, name: g.name, subject: g.subjects?.name ?? null, subjectId: g.subject_id ?? null }))
        .sort((a, b) => a.name.localeCompare(b.name, "cs"));
      setGroups(groupOpts);
      const { data: slots } = await supabase
        .from("class_schedule_slots")
        .select("class_id, subject_id")
        .eq("created_by", uid)
        .is("group_id", null)
        .not("subject_id", "is", null);
      const courseSubjectIds = [...new Set([
        ...subjIds,
        ...groupOpts.map((group) => group.subjectId).filter(Boolean),
        ...((slots ?? []) as any[]).map((slot) => slot.subject_id).filter(Boolean),
      ])] as string[];
      const [{ data: linkedSubjects }, { data: ownedSubjects }] = await Promise.all([
        courseSubjectIds.length
          ? supabase.from("subjects").select("id, name").in("id", courseSubjectIds)
          : Promise.resolve({ data: [] as any[] }),
        supabase.from("subjects").select("id, name").eq("created_by", uid),
      ]);
      const catalogRows = [...new Map([...((linkedSubjects ?? []) as any[]), ...((ownedSubjects ?? []) as any[])].map((subject) => [subject.id, subject])).values()];
      setCourseSubjects(catalogRows.map((subject) => ({
        id: subject.id,
        name: subject.name,
        classIds: ((slots ?? []) as any[]).filter((slot) => slot.subject_id === subject.id).map((slot) => slot.class_id),
        groupIds: groupOpts.filter((group) => group.subjectId === subject.id).map((group) => group.id),
      })));
      let gmRows: any[] = [];
      if (groupOpts.length > 0) {
        const { data: gm } = await supabase
          .from("subject_group_members")
          .select("group_id, student_id")
          .in("group_id", groupOpts.map((g) => g.id));
        gmRows = (gm ?? []) as any[];
        setGroupMembers(gmRows as any);
      }
      let plans: Record<string, string> = {};
      const planIds = [...new Set(asgRows.map((a) => a.lesson_plan_id).filter(Boolean))];
      if (planIds.length > 0) {
        const { data: lp } = await supabase.from("lesson_plans").select("id, subject").in("id", planIds);
        for (const p of (lp ?? []) as any[]) plans[p.id] = p.subject || "";
      }
      const enriched: Assignment[] = asgRows.map((a) => ({
        ...a,
        subject:
          (a.subject_id && subjName[a.subject_id]) ||
          (a.lesson_plan_id ? (plans[a.lesson_plan_id] || null) : null),
      }));
      setAssignments(enriched);
      setRecipientsMap(await fetchRecipientsMap(enriched.map((a) => a.id)));

      // Class members for those classes
      const classIds = classOpts.map((c) => c.id);
      let cmRows: any[] = [];
      if (classIds.length > 0) {
        const { data: cm } = await supabase
          .from("class_members")
          .select("class_id, user_id")
          .in("class_id", classIds);
        cmRows = (cm ?? []) as any[];
        setClassMembers(cmRows as any);
      }

      // Attempts for those assignments
      const asgIds = enriched.map((a) => a.id);
      if (asgIds.length > 0) {
        const { data: at } = await supabase
          .from("assignment_attempts")
          .select("id, assignment_id, student_id, status, score, max_score, started_at, submitted_at, attempt_number, answers")
          .in("assignment_id", asgIds);
        setAttempts((at ?? []) as any);
      }

      // Profiles for student names
      const studentIds = [...new Set([...cmRows.map((m: any) => m.user_id), ...gmRows.map((m: any) => m.student_id)])];
      if (studentIds.length > 0) {
        const { data: pf } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, email")
          .in("id", studentIds);
        const map: Record<string, { first_name: string; last_name: string; email: string | null }> = {};
        for (const p of (pf ?? []) as any[]) map[p.id] = { first_name: p.first_name || "", last_name: p.last_name || "", email: p.email || null };
        setProfiles(map);
      }
      setLoading(false);
    })().catch((e) => {
      toast({ title: "Chyba načítání", description: e.message, variant: "destructive" });
      setLoading(false);
    });
  }, [toast]);

  // Filtered datasets
  const groupToClass = useMemo(() => groupsFullyInClass(groupMembers, classMembers), [groupMembers, classMembers]);
  const subjectOpts = useMemo(
    () => courseSubjectOptions(classFilter, assignments, courseSubjects, groupToClass),
    [assignments, classFilter, courseSubjects, groupToClass],
  );
  // Po změně třídy/skupiny: neplatný předmět → Všechny předměty.
  useEffect(() => {
    const next = keepSubject(subjectFilter, subjectOpts);
    if (next !== subjectFilter) {
      setSubjectFilter(next);
      saveAssignmentFilter("subject", next);
    }
  }, [subjectOpts, subjectFilter]);
  const filteredAssignments = useMemo(
    () => filterAssignments(assignments, classFilter, subjectFilter, groupToClass, statusFilter),
    [assignments, classFilter, subjectFilter, groupToClass, statusFilter],
  );
  const counts = useMemo(
    () => statusCounts(filterAssignments(assignments, classFilter, subjectFilter, groupToClass)),
    [assignments, classFilter, subjectFilter, groupToClass],
  );
  /** Žáci, kterým je úkol určen (třída nebo skupina). */
  const membersOfAssignment = useMemo(() => {
    const byClass = new Map<string, string[]>();
    classMembers.forEach((m) => byClass.set(m.class_id, [...(byClass.get(m.class_id) ?? []), m.user_id]));
    const byGroup = new Map<string, string[]>();
    groupMembers.forEach((m) => byGroup.set(m.group_id, [...(byGroup.get(m.group_id) ?? []), m.student_id]));
    return (a: Assignment): string[] =>
      effectiveRecipients(a.class_id ? byClass.get(a.class_id) ?? [] : a.group_id ? byGroup.get(a.group_id) ?? [] : [], recipientsMap[a.id]);
  }, [classMembers, groupMembers, recipientsMap]);
  /** Žáci ve vybraném rozsahu. */
  const scopeStudentIds = useMemo(() => {
    const p = parseScope(classFilter);
    if (p.kind === "group") return new Set(groupMembers.filter((m) => m.group_id === p.id).map((m) => m.student_id));
    if (p.kind === "class") return new Set(classMembers.filter((m) => m.class_id === p.id).map((m) => m.user_id));
    return new Set([...classMembers.map((m) => m.user_id), ...groupMembers.map((m) => m.student_id)]);
  }, [classFilter, classMembers, groupMembers]);

  const filteredAsgIds = useMemo(() => new Set(filteredAssignments.map((a) => a.id)), [filteredAssignments]);
  const filteredAttempts = useMemo(
    () => attempts.filter((a) => filteredAsgIds.has(a.assignment_id)),
    [attempts, filteredAsgIds],
  );
  const bestFilteredAttempts = useMemo(
    () => [...bestAttemptsBy(filteredAttempts, (attempt) => `${attempt.assignment_id}:${attempt.student_id}`).values()],
    [filteredAttempts],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows: ReturnType<typeof summarizePerformance>[] = [];
      for (const assignment of filteredAssignments) {
        const assignmentAttempts = filteredAttempts.filter((attempt) => attempt.assignment_id === assignment.id && attempt.status === "submitted");
        if (assignment.lesson_id) {
          const [activities, resultResponse] = await Promise.all([
            fetchLessonActivities(assignment.lesson_id, assignment.lesson_source),
            supabase.from("student_activity_results").select("user_id, activity_index, score, max_score, completed_at").eq("lesson_id", assignment.lesson_id).in("user_id", [...scopeStudentIds]),
          ]);
          const resultRows = (resultResponse.data ?? []) as any[];
          activities.forEach((activity) => {
            const activityRows = resultRows.filter((row) => row.activity_index === activity.index);
            const learners = [...new Set(activityRows.map((row) => row.user_id))].map((studentId) => ({
              learnerId: studentId,
              learnerName: `${profiles[studentId]?.first_name ?? ""} ${profiles[studentId]?.last_name ?? ""}`.trim() || "Žák",
              attempts: activityRows.filter((row) => row.user_id === studentId).map((row) => ({
                correctRatio: resultRatio(row) ?? 0,
                order: new Date(row.completed_at ?? 0).getTime(),
              })),
            }));
            rows.push(summarizePerformance({ key: `${assignment.id}:lesson:${activity.index}`, label: activity.title, assignmentId: assignment.id, assignmentTitle: assignment.title }, learners));
          });
        }
        if (assignment.worksheet_id) {
          const { data } = await supabase.from("worksheets").select("spec").eq("id", assignment.worksheet_id).maybeSingle();
          const spec = (data as any)?.spec;
          for (const variant of Array.isArray(spec?.variants) ? spec.variants : []) {
            const items = new Map<string, any>((variant.items ?? []).map((item: any) => [item.id, item]));
            for (const key of spec?.answerKeys?.[variant.variantId] ?? []) {
              const item = items.get(key.itemId);
              if (!item || !SCORABLE_WORKSHEET_TYPES.has(item.type)) continue;
              const learners = [...new Set(assignmentAttempts.map((attempt) => attempt.student_id))].flatMap((studentId) => {
                const studentAttempts = assignmentAttempts.filter((attempt) => attempt.student_id === studentId && key.itemId in (attempt.answers ?? {}));
                return studentAttempts.length ? [{
                  learnerId: studentId,
                  learnerName: `${profiles[studentId]?.first_name ?? ""} ${profiles[studentId]?.last_name ?? ""}`.trim() || "Žák",
                  attempts: studentAttempts.map((attempt) => ({
                    correctRatio: isWorksheetAnswerCorrect(item, attempt.answers[key.itemId], key.correctAnswer) ? 1 : 0,
                    order: Number(attempt.attempt_number) || 0,
                  })),
                }] : [];
              });
              rows.push(summarizePerformance({ key: `${assignment.id}:worksheet:${variant.variantId}:${key.itemId}`, label: worksheetItemLabelNumbered(item, variant.items ?? []), assignmentId: assignment.id, assignmentTitle: assignment.title }, learners));
            }
          }
        }
      }
      if (!cancelled) setRichStrengthRows(rows);
    })();
    return () => { cancelled = true; };
  }, [filteredAssignments, filteredAttempts, profiles, scopeStudentIds]);

  // KPIs
  const kpis = useMemo(() => {
    const submitted = filteredAttempts.filter((a) => a.status === "submitted");

    // Avg time spent (minutes) on submitted attempts
    const durations = submitted
      .filter((a) => a.submitted_at)
      .map((a) => (new Date(a.submitted_at!).getTime() - new Date(a.started_at).getTime()) / 60000)
      .filter((m) => m > 0 && m < 24 * 60);
    const avgMinutes = durations.length
      ? Math.round(durations.reduce((s, x) => s + x, 0) / durations.length)
      : 0;

    // Completion %: submitted distinct (student, assignment) / expected (class members × assignments)
    const expected = filteredAssignments.reduce((sum, a) => sum + membersOfAssignment(a).length, 0);
    const doneSet = new Set(submitted.map((a) => `${a.assignment_id}:${a.student_id}`));
    const completionPct = expected > 0 ? Math.round((doneSet.size / expected) * 100) : 0;

    // Engagement: distinct active students in last 7 days / total students in scope
    const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const activeStudents = new Set(
      filteredAttempts
        .filter((a) => new Date(a.started_at).getTime() >= since)
        .map((a) => a.student_id),
    );
    const totalStudents = scopeStudentIds.size;
    const engagementPct = totalStudents > 0 ? Math.round((activeStudents.size / totalStudents) * 100) : 0;

    return {
      avgMinutes,
      completionPct,
      engagementPct,
      activeStudents: activeStudents.size,
      totalStudents,
      submittedCount: new Set(submitted.map((attempt) => `${attempt.assignment_id}:${attempt.student_id}`)).size,
    };
  }, [filteredAttempts, filteredAssignments, membersOfAssignment, scopeStudentIds]);

  // 30-day chart
  const chartData = useMemo(() => {
    const days: Record<string, number> = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days[fmtDate(d)] = 0;
    }
    for (const a of filteredAttempts) {
      if (a.status !== "submitted" || !a.submitted_at) continue;
      const key = fmtDate(new Date(a.submitted_at));
      if (key in days) days[key] += 1;
    }
    return Object.entries(days).map(([date, count]) => ({
      date,
      label: new Date(date).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" }),
      count,
    }));
  }, [filteredAttempts]);

  // Top problems: per-question incorrect rate
  const strengthPanel = useMemo(() => {
    const rows = [];
    for (const a of filteredAssignments) {
      const items = Array.isArray(a.activity_data) ? a.activity_data : [];
      const submitted = filteredAttempts.filter(
        (at) => at.assignment_id === a.id && at.status === "submitted",
      );
      items.forEach((item: any, idx: number) => {
        const qText = String(item?.question || item?.title || item?.prompt || `Otázka ${idx + 1}`).slice(0, 140);
        const learners = [...new Set(submitted.map((attempt) => attempt.student_id))].flatMap((studentId) => {
          const studentAttempts = submitted.filter((attempt) => attempt.student_id === studentId && (attempt.answers as any)?.[idx] !== undefined);
          if (!studentAttempts.length) return [];
          return [{ learnerId: studentId, attempts: studentAttempts.map((attempt) => {
            const answer = (attempt.answers as any)?.[idx];
            const correct = (item.type === "mcq" && answer === item.correctIndex)
              || (item.type === "true_false" && answer === item.isTrue)
              || (item.type === "short_answer" && typeof answer === "string" && typeof item.correctAnswer === "string" && answer.trim().toLowerCase() === item.correctAnswer.trim().toLowerCase());
            return { correctRatio: correct ? 1 : 0, order: Number(attempt.attempt_number) || 0 };
          }) }];
        });
        rows.push(summarizePerformance({ key: `${a.id}:${idx}`, label: qText, assignmentId: a.id, assignmentTitle: a.title }, learners));
      });
    }
    return splitStrengthsWeaknesses([...rows, ...richStrengthRows]);
  }, [filteredAssignments, filteredAttempts, richStrengthRows]);

  const handleExportXlsx = () => {
    const studentName = (id: string) => formatStudentName({ ...profiles[id], student_id: id });
    const className = (a?: Assignment) =>
      a?.class_id
        ? classes.find((c) => c.id === a.class_id)?.name ?? ""
        : a?.group_id ? groups.find((g) => g.id === a.group_id)?.name ?? "" : "";
    const asgById = new Map(filteredAssignments.map((a) => [a.id, a]));

    // Sheet 1: Class overview – per student
    const studentIds = [...scopeStudentIds].sort((a, b) => compareStudents(
      { ...profiles[a], student_id: a },
      { ...profiles[b], student_id: b },
    ));
    const overviewRows = studentIds.map((sid) => {
      const studentAttempts = bestFilteredAttempts.filter(
        (a) => a.student_id === sid && a.status === "submitted",
      );
      const scores = studentAttempts
        .filter((a) => a.score !== null && a.max_score && a.max_score > 0)
        .map((a) => (a.score! / a.max_score!) * 100);
      const avg = scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : 0;
      const expected = filteredAssignments.filter((a) => membersOfAssignment(a).includes(sid)).length;
      const doneIds = new Set(studentAttempts.map((a) => a.assignment_id));
      const completionPct = expected > 0 ? Math.round((doneIds.size / expected) * 100) : 0;
      return {
        "Jméno": studentName(sid),
        "Průměr (%)": avg,
        "Dokončeno": `${doneIds.size} / ${expected}`,
        "Dokončeno (%)": completionPct,
      };
    });

    // Sheet 2: Detailed results
    const detailRows = bestFilteredAttempts
      .filter((a) => a.status === "submitted")
      .map((a) => {
        const asg = asgById.get(a.assignment_id);
        const pct = a.score !== null && a.max_score && a.max_score > 0
          ? Math.round((a.score / a.max_score) * 100) : null;
        return {
          "Datum": a.submitted_at ? new Date(a.submitted_at).toLocaleString("cs-CZ") : "",
          "Žák": studentName(a.student_id),
          "Třída": className(asg),
          "Úkol/Test": asg?.title ?? "",
          "Předmět": asg?.subject ?? "",
          "Skóre": a.score ?? "",
          "Max": a.max_score ?? "",
          "Úspěšnost (%)": pct ?? "",
        };
      })
      .sort((a, b) => String(b["Datum"]).localeCompare(String(a["Datum"])));

    const stamp = new Date().toISOString().slice(0, 10);
    downloadCSV(`vysledky_${stamp}_prehled.csv`, overviewRows);
    downloadCSV(`vysledky_${stamp}_detail.csv`, detailRows);
    toast({ title: "Export dokončen", description: "Soubory CSV byly staženy." });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 container mx-auto px-4 py-12 max-w-6xl" style={{ paddingTop: "calc(70px + 3rem)" }}>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl font-bold">Výsledky a analytika</h1>
            <p className="text-muted-foreground mt-1">
              Přehled aktivity vašich tříd, zapojení žáků a problematické otázky.
            </p>
          </div>
          <Button onClick={handleExportXlsx} disabled={loading} variant="outline">
            <FileSpreadsheet className="w-4 h-4" /> Exportovat do Excel
          </Button>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <AssignmentListFilters
              classes={classes}
              groups={groups}
              subjects={subjectOpts}
              scope={classFilter}
              subject={subjectFilter}
              status={statusFilter}
              counts={counts}
              loading={loading}
              onScopeChange={(value) => { setClassFilter(value); saveAssignmentFilter("scope", value); }}
              onSubjectChange={(value) => { setSubjectFilter(value); saveAssignmentFilter("subject", value); }}
              onStatusChange={(value) => { setStatusFilter(value); saveAssignmentFilter("status", value); }}
            />
          </CardContent>
        </Card>

        <TeacherEvaluationPanel defaultScope={classFilter} defaultSubject={subjectFilter} />

        {loading ? (
          <p className="text-muted-foreground">Načítání…</p>
        ) : (
          <>
            {/* Overview KPIs */}
            <div className="grid gap-4 sm:grid-cols-3 mb-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <Clock className="w-4 h-4" /> Průměrný čas v lekci
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{kpis.avgMinutes} <span className="text-base font-normal text-muted-foreground">min</span></div>
                  <p className="text-xs text-muted-foreground mt-1">{kpis.submittedCount} odevzdaných pokusů</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="w-4 h-4" /> Dokončenost úkolů
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{kpis.completionPct}%</div>
                  <p className="text-xs text-muted-foreground mt-1">napříč třídami v rozsahu filtru</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <Users className="w-4 h-4" /> Engagement (7 dní)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{kpis.engagementPct}%</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpis.activeStudents} z {kpis.totalStudents} žáků aktivních
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* 30-day chart */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" /> Aktivita za posledních 30 dní
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer>
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        interval={Math.max(0, Math.floor(chartData.length / 10) - 1)}
                      />
                      <YAxis allowDecimals={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                        labelStyle={{ color: "hsl(var(--foreground))" }}
                        formatter={(v: any) => [`${v} odevzdání`, "Počet"]}
                      />
                      <Bar dataKey="count" shape={<BrandGradientBar radius={[4, 4, 0, 0]} />} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Silné a slabé stránky */}
            <Card className="mb-10">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-destructive" /> Silné a slabé stránky
                </CardTitle>
              </CardHeader>
              <CardContent>
                {parseScope(classFilter).kind === "all" ? (
                  <p className="text-sm text-muted-foreground">Vyberte třídu nebo skupinu</p>
                ) : scopeStudentIds.size < 3 ? (
                  <p className="text-sm text-muted-foreground">Málo dat pro spolehlivé závěry</p>
                ) : strengthPanel.strong.length === 0 && strengthPanel.weak.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Zatím nejsou k dispozici data o úspěšnosti aktivit a otázek.
                  </p>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2">
                    {[{ title: "5 nejsilnějších", rows: strengthPanel.strong.slice(0, 5) }, { title: "5 nejslabších", rows: strengthPanel.weak.slice(0, 5) }].map((section) => (
                      <div key={section.title} className="space-y-2">
                        <h3 className="text-sm font-semibold">{section.title}</h3>
                        {section.rows.length === 0 ? <p className="text-xs text-muted-foreground">Žádné položky.</p> : (
                          <ul className="space-y-2">{section.rows.map((row) => (
                            <li key={row.key} className="rounded-md border border-border p-3">
                              <Button
                                variant="link"
                                className="h-auto p-0 text-xs"
                                onClick={() => {
                                  const selected = filteredAssignments.find((assignment) => assignment.id === row.assignmentId);
                                  if (selected) setDetailAssignment(selected as AssignmentDetailAssignment);
                                }}
                              >
                                {row.assignmentTitle}
                              </Button>
                              <p className="truncate text-sm font-medium">{row.label}</p>
                              <p className="text-xs text-muted-foreground">První {row.firstPct}% · nejlepší {row.bestPct}% · opakovalo {row.repeaters}</p>
                            </li>
                          ))}</ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* Existing class detail manager */}
        <ClassResultsManager />
        <AssignmentDetailDialog
          assignment={detailAssignment}
          open={detailAssignment !== null}
          onOpenChange={(open) => { if (!open) setDetailAssignment(null); }}
        />
      </main>
      <SiteFooter />
    </div>
  );
};

export default TeacherResults;
