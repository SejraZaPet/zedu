import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Minus,
  ChevronDown,
  ChevronRight,
  FileText,
  ExternalLink,
  MessageSquare,
  Save,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import { cn } from "@/lib/utils";
import AssignmentMaterialsList from "@/components/assignments/AssignmentMaterialsList";
import AssignmentStudentPreview from "@/components/assignments/AssignmentStudentPreview";
import { parseMaterials, type AssignmentMaterial } from "@/lib/assignment-materials";
import { getStudentAttachmentSignedUrl } from "@/lib/portfolio";
import { resolveLinkedLesson, type LinkedLessonInfo } from "@/lib/linked-lesson";
import { BookOpen, BarChart3, Check, Eye } from "lucide-react";
import { fetchLessonActivities } from "@/lib/lesson-activity-index";
import {
  bestResultsByActivity,
  computeLessonActivityProgress,
  type LessonActivityProgress,
} from "@/lib/lesson-activity-progress";
import LessonActivityChecklist from "@/components/assignments/LessonActivityChecklist";
import AssignmentDifficultyStats from "@/components/admin/AssignmentDifficultyStats";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import AssignmentDescription from "@/components/assignments/AssignmentDescription";
import WorksheetAttemptGrading, { type TeacherGrading } from "@/components/admin/WorksheetAttemptGrading";
import GradingFeedbackSuggestionButton from "@/components/assignments/GradingFeedbackSuggestionButton";
import { requestAssignmentFeedback } from "@/lib/grading-feedback";
import { bestAttempt, resultRatio } from "@/lib/best-results";

type StudentStatus = "not_started" | "in_progress" | "submitted" | "lesson_in_progress" | "lesson_done";

const STATUS_CONFIG: Record<StudentStatus, { label: string; icon: typeof CheckCircle2; className: string }> = {
  not_started: { label: "Nezahájeno", icon: Minus, className: "bg-muted text-muted-foreground" },
  in_progress: { label: "Rozpracováno", icon: AlertCircle, className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
  submitted: { label: "Odevzdáno", icon: CheckCircle2, className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  lesson_in_progress: { label: "Lekce zahájena", icon: AlertCircle, className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
  lesson_done: { label: "Lekce splněna", icon: CheckCircle2, className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
};

/** Rychlé reakce učitele – jedna z nich se ukládá do teacher_feedback_emoji. */
const FEEDBACK_EMOJIS = ["👍", "🎉", "💡", "❗", "✅"];

export interface AssignmentDetailAssignment {
  id: string;
  title: string;
  description?: string | null;
  deadline?: string | null;
  materials?: unknown;
  class_id?: string | null;
  group_id?: string | null;
  lesson_id?: string | null;
  lesson_source?: string | null;
  worksheet_id?: string | null;
  is_portfolio_task?: boolean | null;
  settings?: unknown;
}

interface AttemptInfo {
  id: string;
  status: string;
  score: number | null;
  max_score: number | null;
  submitted_at: string | null;
  last_saved_at: string | null;
  answers: Record<string, unknown> | null;
  progress?: Record<string, unknown> | null;
  submission_note: string | null;
  teacher_feedback_text: string | null;
  teacher_feedback_emoji: string | null;
  teacher_feedback_at: string | null;
  attempt_number: number;
  group_id?: string | null;
}

interface StudentRow {
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: StudentStatus;
  attemptCount: number;
  bestScore: number | null;
  maxScore: number | null;
  lastActivity: string | null;
  /** Zobrazený pokus: výchozí je nejlepší odevzdaný, jinak poslední. */
  latestAttempt: AttemptInfo | null;
  attempts: AttemptInfo[];
  /** Žák po odevzdání otevřel list znovu a má nový rozpracovaný pokus. */
  reopenedDraft?: boolean;
  attachments: Array<{ id: string; file_name: string; file_path: string }>;
  /** Splnění povinných aktivit propojené lekce (jen když je lekce nastavená). */
  lessonProgress?: {
    done: number;
    total: number;
    completionPct: number;
    completedAvgPct: number | null;
  };
  /** Rozpis aktivit lekce (povinné + další) s nejlepším výsledkem. */
  activityProgress?: LessonActivityProgress;
}

interface Props {
  assignment: AssignmentDetailAssignment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Needitovatelný přehled zadání + stav odevzdání jednotlivých žáků
 * s panelem zpětné vazby učitele (emoji + slovní hodnocení).
 */
const AssignmentDetailDialog = ({ assignment, open, onOpenChange }: Props) => {
  const [studentViewOpen, setStudentViewOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [attachUrls, setAttachUrls] = useState<Record<string, string>>({});
  const [materials, setMaterials] = useState<AssignmentMaterial[]>([]);
  /** Žáci, kterým je úloha zadaná – vstup pro statistiku obtížnosti. */
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [statsOpen, setStatsOpen] = useState(false);
  /** Lekce z učebnice propojená se zadáním (nepovinná). */
  const [linkedLesson, setLinkedLesson] = useState<LinkedLessonInfo | null>(null);

  useEffect(() => {
    if (!assignment?.lesson_id) {
      setLinkedLesson(null);
      return;
    }
    let cancelled = false;
    resolveLinkedLesson(assignment.lesson_id, assignment.lesson_source ?? null)
      .then((info) => {
        if (!cancelled) setLinkedLesson(info);
      })
      .catch(() => {
        if (!cancelled) setLinkedLesson(null);
      });
    return () => {
      cancelled = true;
    };
  }, [assignment?.lesson_id, assignment?.lesson_source]);

  const load = useCallback(async () => {
    if (!assignment) return;
    setLoading(true);
    try {
      setMaterials(parseMaterials(assignment.materials));

      // Členové cílové třídy nebo skupiny předmětu
      let studentIds: string[] = [];
      if (assignment.group_id) {
        const { data } = await supabase
          .from("subject_group_members")
          .select("student_id")
          .eq("group_id", assignment.group_id);
        studentIds = (data || []).map((m: any) => m.student_id).filter(Boolean);
      } else if (assignment.class_id) {
        const { data } = await supabase
          .from("class_members")
          .select("user_id")
          .eq("class_id", assignment.class_id);
        studentIds = (data || []).map((m: any) => m.user_id).filter(Boolean);
      }

      const [attemptsRes, filesRes] = await Promise.all([
        supabase
          .from("assignment_attempts" as any)
          .select("*")
          .eq("assignment_id", assignment.id),
        supabase
          .from("assignment_attachments" as any)
          .select("id, student_id, file_name, file_path")
          .eq("assignment_id", assignment.id),
      ]);

      const attemptsByStudent: Record<string, any[]> = {};
      ((attemptsRes.data as any[]) || []).forEach((att: any) => {
        if (!attemptsByStudent[att.student_id]) attemptsByStudent[att.student_id] = [];
        attemptsByStudent[att.student_id].push(att);
        if (!studentIds.includes(att.student_id)) studentIds.push(att.student_id);
      });

      const sharedGroupIds = [...new Set(((attemptsRes.data ?? []) as any[]).map((a) => a.group_id).filter(Boolean))] as string[];
      const sharedMembersByGroup: Record<string, string[]> = {};
      if (sharedGroupIds.length) {
        const { data: sharedMembers } = await supabase.from("assignment_group_members").select("group_id, student_id").in("group_id", sharedGroupIds);
        for (const member of sharedMembers ?? []) {
          (sharedMembersByGroup[member.group_id] ??= []).push(member.student_id);
          const shared = ((attemptsRes.data ?? []) as any[]).filter((a) => a.group_id === member.group_id);
          const combined = [...(attemptsByStudent[member.student_id] ?? []), ...shared];
          attemptsByStudent[member.student_id] = [...new Map(combined.map((a) => [a.id, a])).values()];
          if (!studentIds.includes(member.student_id)) studentIds.push(member.student_id);
        }
      }

      const filesByStudent: Record<string, any[]> = {};
      ((filesRes.data as any[]) || []).forEach((f: any) => {
        if (!filesByStudent[f.student_id]) filesByStudent[f.student_id] = [];
        filesByStudent[f.student_id].push(f);
      });

      if (studentIds.length === 0) {
        setStudents([]);
        setStudentIds([]);
        return;
      }

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, email")
        .in("id", studentIds);
      const profileMap: Record<string, any> = {};
      (profiles || []).forEach((p: any) => { profileMap[p.id] = p; });

      const rows: StudentRow[] = studentIds.map((sid) => {
        const profile = profileMap[sid] || {};
        const atts = (attemptsByStudent[sid] || []).slice().sort(
          (a: any, b: any) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0),
        );
        const submitted = atts.filter((a: any) => a.status === "submitted");
        const inProg = atts.find((a: any) => a.status === "in_progress");

        let status: StudentStatus = "not_started";
        if (submitted.length > 0) status = "submitted";
        else if (inProg) status = "in_progress";

        const dates = atts.map((a: any) => a.submitted_at || a.last_saved_at).filter(Boolean) as string[];
        const latest = bestAttempt(atts) ?? atts[0];
        const mappedAttempts: AttemptInfo[] = atts.map((item: any) => ({
          id: item.id,
          status: item.status,
          score: item.score ?? null,
          max_score: item.max_score ?? null,
          submitted_at: item.submitted_at ?? null,
          last_saved_at: item.last_saved_at ?? null,
          answers: item.answers ?? null,
          progress: item.progress ?? null,
          submission_note: item.submission_note ?? null,
          teacher_feedback_text: item.teacher_feedback_text ?? null,
          teacher_feedback_emoji: item.teacher_feedback_emoji ?? null,
          teacher_feedback_at: item.teacher_feedback_at ?? null,
          attempt_number: item.attempt_number ?? 0,
          group_id: item.group_id ?? null,
        }));
        const bestSubmitted = bestAttempt(mappedAttempts);
        const reopenedDraft = !!submitted[0] && atts[0]?.status === "in_progress" && atts[0].id !== submitted[0].id;

        return {
          studentId: sid,
          firstName: profile.first_name || "",
          lastName: profile.last_name || "",
          email: profile.email || "",
          status,
          attemptCount: atts.length,
          bestScore: bestSubmitted?.score ?? null,
          maxScore: bestSubmitted?.max_score ?? null,
          lastActivity: dates.length > 0 ? dates.sort().reverse()[0] : null,
          reopenedDraft,
          latestAttempt: latest ? mappedAttempts.find((item) => item.id === latest.id) ?? null : null,
          attempts: mappedAttempts,
          attachments: latest?.group_id
            ? [...new Map(
                (sharedMembersByGroup[latest.group_id] ?? [sid])
                  .flatMap((memberId) => filesByStudent[memberId] ?? [])
                  .map((file) => [file.id, file]),
              ).values()]
            : filesByStudent[sid] || [],
        };
      });

      // Výsledky povinných aktivit propojené lekce – u úloh bez pracovního listu
      // a bez portfolia je to jediný zdroj informace o dokončení.
      if (assignment.lesson_id) {
        const activities = await fetchLessonActivities(assignment.lesson_id, assignment.lesson_source ?? null);
        const requiredIdx = activities.filter((a) => a.required).map((a) => a.index);
        const { data: results } = await supabase
          .from("student_activity_results")
          .select("user_id, activity_index, score, max_score, completed_at")
          .eq("lesson_id", assignment.lesson_id)
          .in("user_id", studentIds);

        const rowsByStudent: Record<string, any[]> = {};
        ((results as any[]) || []).forEach((r) => {
          (rowsByStudent[r.user_id] ??= []).push(r);
        });

        rows.forEach((row) => {
          // Nejlepší výsledek na aktivitu – nezávisle na pořadí řádků.
          const best = bestResultsByActivity(rowsByStudent[row.studentId] ?? []);
          const progress = computeLessonActivityProgress(activities, best);
          row.activityProgress = progress;
          let done = progress.done;
          const total = progress.total;
          let completedAvgPct = progress.completedAvgPct;
          if (requiredIdx.length === 0) {
            // Lekce bez povinných aktivit: jako dosud se počítají všechny hotové aktivity.
            const ratios = [...best.values()].map((b) => b.ratio).filter((v): v is number => v !== null);
            done = best.size;
            completedAvgPct = ratios.length > 0 ? Math.round((ratios.reduce((a, v) => a + v, 0) / ratios.length) * 100) : null;
          }
          row.lessonProgress = { done, total, completionPct: progress.completionPct, completedAvgPct };
          // Stav se rozhoduje po žácích: žák bez jakéhokoli pokusu dostane stav podle
          // aktivit lekce (pokusy jiných žáků na to nemají vliv).
          if (row.attemptCount === 0 && done > 0) {
            row.status = total > 0 && done >= total ? "lesson_done" : "lesson_in_progress";
          }
        });

      }

      rows.sort((a, b) => a.lastName.localeCompare(b.lastName, "cs"));
      setStudents(rows);
      setStudentIds(studentIds);
      setDrafts(
        Object.fromEntries(
          rows.flatMap((r) => r.attempts.map((attempt) => [attempt.id, attempt.teacher_feedback_text || ""])),
        ),
      );
    } catch (e: any) {
      toast({ title: "Chyba", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [assignment]);

  useEffect(() => {
    if (!open) {
      setExpanded(null);
      return;
    }
    load();
  }, [open, load]);

  /** Podepsané odkazy na přílohy žáka načteme až při rozbalení řádku. */
  const ensureAttachmentUrls = async (row: StudentRow) => {
    const missing = row.attachments.filter((a) => !attachUrls[a.id]);
    if (missing.length === 0) return;
    const entries = await Promise.all(
      missing.map(async (a) => [a.id, (await getStudentAttachmentSignedUrl(a.file_path)) || ""] as const),
    );
    setAttachUrls((prev) => ({ ...prev, ...Object.fromEntries(entries.filter(([, url]) => url)) }));
  };

  const patchAttempt = async (row: StudentRow, patch: Record<string, unknown>) => {
    const attempt = row.latestAttempt;
    if (!attempt) return;
    setSavingId(attempt.id);
    try {
      let notificationFailed = false;
      const { data: { user } } = await supabase.auth.getUser();
      const full = {
        ...patch,
        teacher_feedback_at: new Date().toISOString(),
        teacher_feedback_by: user?.id ?? null,
      };
      const { error } = await supabase
        .from("assignment_attempts" as any)
        .update(full as any)
        .eq("id", attempt.id);
      if (error) throw error;

      // Notifikaci žákovi pošleme jen při skutečné změně hodnoty zpětné vazby.
      const emojiChanged =
        "teacher_feedback_emoji" in patch &&
        (patch.teacher_feedback_emoji ?? null) !== (attempt.teacher_feedback_emoji ?? null);
      const textChanged =
        "teacher_feedback_text" in patch &&
        (patch.teacher_feedback_text ?? null) !== (attempt.teacher_feedback_text ?? null);
      if ((emojiChanged || textChanged) && user && assignment) {
        const nextEmoji = "teacher_feedback_emoji" in patch
          ? (patch.teacher_feedback_emoji as string | null)
          : attempt.teacher_feedback_emoji;
        const nextText = "teacher_feedback_text" in patch
          ? (patch.teacher_feedback_text as string | null)
          : attempt.teacher_feedback_text;
        const snippet = nextText ? (nextText.length > 140 ? nextText.slice(0, 140) + "…" : nextText) : null;
        const body = snippet
          ? snippet
          : nextEmoji
            ? `Učitel zareagoval ${nextEmoji} na tvé odevzdání úkolu „${assignment.title}“.`
            : `Učitel aktualizoval zpětnou vazbu k úkolu „${assignment.title}“.`;
        // Chybu notifikace hlásíme viditelně – hodnocení už uložené je,
        // ale učitel musí vědět, že se žákovi neozvalo upozornění.
        const { error: notifyError } = await supabase.from("notifications").insert({
          recipient_id: row.studentId,
          sender_id: user.id,
          sender_role: "teacher",
          type: "assignment_feedback",
          title: "Nová zpětná vazba k úkolu",
          body,
          link: `/student/ulohy/${assignment.id}`,
          status: "sent",
          sent_at: new Date().toISOString(),
          payload: { assignment_id: assignment.id, attempt_id: attempt.id },
        } as any);
        if (notifyError) {
          notificationFailed = true;
          console.warn("[patchAttempt] notification insert failed", notifyError);
          toast({
            title: "Hodnocení uloženo, ale upozornění se neodeslalo",
            description: notifyError.message,
            variant: "destructive",
          });
        }
      }

      setStudents((prev) =>
        prev.map((r) =>
          r.studentId === row.studentId && r.latestAttempt
            ? { ...r, latestAttempt: { ...r.latestAttempt, ...(full as any) } }
            : r,
        ),
      );
      if (!notificationFailed) toast({ title: "Hodnocení uloženo" });
    } catch (e: any) {
      toast({ title: "Chyba", description: e.message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  /**
   * Uloží body po položkách do `progress._teacher_grading` (odpovědi žáka se nemění)
   * a součet do score/max_score; žák dostane notifikaci assignment_feedback.
   */
  const saveGrading = async (
    row: StudentRow,
    g: Omit<TeacherGrading, "graded_at" | "graded_by">,
  ) => {
    const attempt = row.latestAttempt;
    if (!attempt || !assignment) return;
    setSavingId(attempt.id);
    try {
      let notificationFailed = false;
      const { data: { user } } = await supabase.auth.getUser();
      const now = new Date().toISOString();
      // Aktuální progress načteme těsně před zápisem, abychom nic nepřepsali.
      const { data: cur, error: readErr } = await supabase
        .from("assignment_attempts" as any)
        .select("progress")
        .eq("id", attempt.id)
        .maybeSingle();
      if (readErr) throw readErr;
      const prevProgress = ((cur as any)?.progress && typeof (cur as any).progress === "object")
        ? (cur as any).progress
        : {};
      const grading: TeacherGrading = { ...g, graded_at: now, graded_by: user?.id ?? null };
      const patch = {
        score: g.total,
        max_score: g.max,
        progress: { ...prevProgress, _teacher_grading: grading },
        teacher_feedback_at: now,
        teacher_feedback_by: user?.id ?? null,
      };
      const { error } = await supabase.from("assignment_attempts" as any).update(patch as any).eq("id", attempt.id);
      if (error) throw error;

      if (user) {
        const { error: notifyError } = await supabase.from("notifications").insert({
          recipient_id: row.studentId,
          sender_id: user.id,
          sender_role: "teacher",
          type: "assignment_feedback",
          title: "Nová zpětná vazba k úkolu",
          body: `Učitel ohodnotil tvůj úkol „${assignment.title}“: ${g.total} / ${g.max} bodů.`,
          link: `/student/ulohy/${assignment.id}`,
          status: "sent",
          sent_at: now,
          payload: { assignment_id: assignment.id, attempt_id: attempt.id },
        } as any);
        if (notifyError) {
          notificationFailed = true;
          toast({ title: "Hodnocení uloženo, ale upozornění se neodeslalo", description: notifyError.message, variant: "destructive" });
        }
      }

      setStudents((prev) =>
        prev.map((r) => {
          if (r.studentId !== row.studentId || !r.latestAttempt) return r;
          return {
            ...r,
            bestScore: r.bestScore === null ? g.total : Math.max(r.bestScore, g.total),
            maxScore: g.max,
            latestAttempt: { ...r.latestAttempt, ...patch } as AttemptInfo,
          };
        }),
      );
      if (!notificationFailed) toast({ title: "Hodnocení uloženo", description: `${g.total} / ${g.max} bodů` });
    } catch (e: any) {
      toast({ title: "Chyba", description: e.message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  const suggestFeedback = async (row: StudentRow): Promise<string> => {
    if (!assignment || !row.latestAttempt) throw new Error("Nejdřív vyberte odevzdání.");
    return requestAssignmentFeedback({
      assignment,
      answers: row.latestAttempt.answers,
      submissionNote: row.latestAttempt.submission_note,
      attachments: row.attachments,
      score: row.latestAttempt.score,
      maxScore: row.latestAttempt.max_score,
    });
  };

  const toggleRow = (row: StudentRow) => {
    const next = expanded === row.studentId ? null : row.studentId;
    setExpanded(next);
    if (next) void ensureAttachmentUrls(row);
  };

  const selectAttempt = (studentId: string, attemptId: string) => {
    setStudents((current) => current.map((row) => {
      if (row.studentId !== studentId) return row;
      return { ...row, latestAttempt: row.attempts.find((attempt) => attempt.id === attemptId) ?? row.latestAttempt };
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0 pr-8">
          <DialogTitle className="break-words">{assignment?.title}</DialogTitle>
          {assignment && (
            <Button type="button" size="sm" variant="outline" className="min-h-9" onClick={() => setStudentViewOpen(true)}>
              <Eye className="mr-1 h-3.5 w-3.5" aria-hidden />Žákovský pohled
            </Button>
          )}
        </DialogHeader>
        <AssignmentStudentPreview assignment={assignment} open={studentViewOpen} onOpenChange={setStudentViewOpen} />

        {assignment && (
          <div className="space-y-4">
            {assignment.description && (
              <AssignmentDescription
                description={assignment.description}
                className="rounded-md border border-border bg-muted/30 p-3"
              />
            )}

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="w-3.5 h-3.5" />
              {assignment.deadline
                ? `Termín: ${format(new Date(assignment.deadline), "d. M. yyyy HH:mm", { locale: cs })}`
                : "Bez termínu"}
            </div>

            {linkedLesson && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
                <div className="flex items-center gap-2 text-sm">
                  <BookOpen className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{linkedLesson.title}</span>
                </div>
                <Button size="sm" variant="outline" onClick={() => window.open(linkedLesson.url, "_blank")}>
                  <ExternalLink className="w-3.5 h-3.5 mr-1" />
                  Otevřít
                </Button>
              </div>
            )}

            <AssignmentMaterialsList materials={materials} />

            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Odevzdání žáků</h4>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : students.length === 0 ? (
                <p className="text-sm text-muted-foreground">Žádní žáci k zobrazení.</p>
              ) : (
                <ul className="space-y-2">
                  {students.map((s) => {
                    const cfg = STATUS_CONFIG[s.status];
                    const StatusIcon = cfg.icon;
                    const isOpen = expanded === s.studentId;
                    const attempt = s.latestAttempt;
                    const answerCount = attempt?.answers ? Object.keys(attempt.answers).length : 0;
                    return (
                      <li key={s.studentId} className="rounded-lg border border-border">
                        <button
                          type="button"
                          onClick={() => toggleRow(s)}
                          className="flex w-full items-center gap-2 p-3 text-left hover:bg-muted/40"
                        >
                          {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                          <span className="flex-1 truncate text-sm font-medium">
                            {s.lastName} {s.firstName}
                            {!s.lastName && !s.firstName && (s.email || "Žák")}
                          </span>
                          {attempt?.teacher_feedback_emoji && (
                            <span className="text-base" aria-label="Reakce učitele">
                              {attempt.teacher_feedback_emoji}
                            </span>
                          )}
                          {s.lessonProgress && (
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px]",
                                s.lessonProgress.done === 0
                                  ? "bg-muted text-muted-foreground"
                                  : s.lessonProgress.total > 0 && s.lessonProgress.done >= s.lessonProgress.total
                                       ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                                       : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
                              )}
                              title={`${s.lessonProgress.completionPct} % je skóre z povinných aktivit, nehotové se počítají jako 0 %.`}
                            >
                              {s.lessonProgress.total > 0 && s.lessonProgress.done >= s.lessonProgress.total ? (
                                <Check className="mr-1 h-3 w-3" aria-hidden="true" />
                              ) : (
                                <BookOpen className="mr-1 h-3 w-3" aria-hidden="true" />
                              )}
                              Povinné aktivity {s.lessonProgress.done}/{s.lessonProgress.total} · {s.lessonProgress.completionPct} %
                            </Badge>
                          )}
                          {s.bestScore !== null && (
                            <Badge variant="outline" className="text-[10px]">
                              {s.bestScore}{s.maxScore !== null ? ` / ${s.maxScore}` : ""}
                            </Badge>
                          )}
                          <Badge className={cn(cfg.className, "text-[10px]")}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {cfg.label}
                          </Badge>
                          <span className="hidden sm:inline text-[11px] text-muted-foreground">
                            {s.lastActivity
                              ? format(new Date(s.lastActivity), "d. M. HH:mm", { locale: cs })
                              : "–"}
                          </span>
                        </button>

                        {/* Už zapsané slovní hodnocení vidí učitel i bez rozbalení. */}
                        {!isOpen && attempt?.teacher_feedback_text && (
                          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground line-clamp-2">
                            <MessageSquare className="mr-1 inline w-3 h-3" />
                            {attempt.teacher_feedback_text}
                          </p>
                        )}

                        {isOpen && (
                          <div className="space-y-3 border-t border-border p-3">
                             {s.lessonProgress?.completedAvgPct !== null && s.lessonProgress?.completedAvgPct !== undefined && (
                               <p className="text-xs text-muted-foreground">
                                 Průměrné skóre hotových aktivit: {s.lessonProgress.completedAvgPct} %
                               </p>
                             )}
                            {s.activityProgress && s.activityProgress.required.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-foreground">Povinné aktivity lekce</p>
                                <LessonActivityChecklist entries={s.activityProgress.required} teacher />
                              </div>
                            )}
                            {s.activityProgress && s.activityProgress.other.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-foreground">
                                  Další aktivity{" "}
                                  <span className="font-normal text-muted-foreground">
                                    · nepovinné, do postupu se nepočítají
                                  </span>
                                </p>
                                <LessonActivityChecklist entries={s.activityProgress.other} teacher />
                              </div>
                            )}
                            {!attempt ? (
                              s.lessonProgress && s.lessonProgress.done > 0 ? (
                                <div className="space-y-1 text-sm text-muted-foreground">
                                  <p>
                                    Žák pracoval jen v aktivitách lekce: {s.lessonProgress.done}
                                    {s.lessonProgress.total > 0 ? ` z ${s.lessonProgress.total} povinných` : ""}
                                     .
                                  </p>
                                  <p className="text-xs">
                                    Emoji a slovní hodnocení půjde zapsat, jakmile žák úlohu otevře.
                                  </p>
                                </div>
                              ) : (
                                <p className="text-sm text-muted-foreground">Žák úlohu ještě nezahájil.</p>
                              )
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span>{answerCount} {answerCount === 1 ? "odpověď" : "odpovědí"}</span>
                                  <span>·</span>
                                  <span>{s.attemptCount} {s.attemptCount === 1 ? "pokus" : "pokusů"}</span>
                                  {attempt.submitted_at && (
                                    <>
                                      <span>·</span>
                                      <span>{new Date(attempt.submitted_at).toLocaleString("cs-CZ")}</span>
                                    </>
                                  )}
                                </div>
                                 {s.attempts.length > 1 && (
                                   <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pokusy žáka">
                                     {[...s.attempts].sort((a, b) => a.attempt_number - b.attempt_number).map((item) => (
                                       <Button
                                         key={item.id}
                                         size="sm"
                                         variant={item.id === attempt.id ? "default" : "outline"}
                                         role="tab"
                                         aria-selected={item.id === attempt.id}
                                         onClick={() => selectAttempt(s.studentId, item.id)}
                                       >
                                         Pokus {item.attempt_number}{item.id === bestAttempt(s.attempts)?.id ? " · nejlepší" : ""}
                                         {resultRatio(item) !== null ? ` · ${Math.round((resultRatio(item) ?? 0) * 100)} %` : ""}
                                       </Button>
                                     ))}
                                   </div>
                                 )}
                                {s.reopenedDraft && (
                                  <p className="text-xs text-amber-700 dark:text-amber-300">
                                    Žák otevřel list znovu (rozpracováno). Zobrazen je poslední odevzdaný pokus.
                                  </p>
                                )}

                                <div>
                                  <h5 className="mb-1 text-xs font-semibold">Poznámka žáka</h5>
                                  {attempt.submission_note ? (
                                    <p className="whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-2 text-sm">
                                      {attempt.submission_note}
                                    </p>
                                  ) : (
                                    <p className="text-sm text-muted-foreground">Bez poznámky.</p>
                                  )}
                                </div>

                                <div>
                                  <h5 className="mb-1 text-xs font-semibold">Přílohy</h5>
                                  {s.attachments.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">Žádné přílohy.</p>
                                  ) : (
                                    <ul className="space-y-1">
                                      {s.attachments.map((a) => (
                                        <li key={a.id} className="flex items-center gap-2 text-sm">
                                          <FileText className="w-4 h-4 shrink-0 text-muted-foreground" />
                                          <span className="flex-1 truncate">{a.file_name}</span>
                                          {attachUrls[a.id] && (
                                            <a
                                              href={attachUrls[a.id]}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                            >
                                              <ExternalLink className="w-3 h-3" /> Otevřít
                                            </a>
                                          )}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>

                                {assignment.worksheet_id && (
                                  <WorksheetAttemptGrading
                                    worksheetId={assignment.worksheet_id}
                                    answers={attempt.answers}
                                    existing={(attempt.progress as any)?._teacher_grading ?? null}
                                    saving={savingId === attempt.id}
                                    onSave={(g) => saveGrading(s, g)}
                                  />
                                )}

                                {/* Zpětná vazba učitele */}
                                <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
                                  <h5 className="text-xs font-semibold">Zpětná vazba pro žáka</h5>
                                  <div className="flex flex-wrap gap-1.5">
                                    {FEEDBACK_EMOJIS.map((emoji) => {
                                      const active = attempt.teacher_feedback_emoji === emoji;
                                      return (
                                        <Button
                                          key={emoji}
                                          type="button"
                                          size="sm"
                                          variant={active ? "default" : "outline"}
                                          className="h-8 w-9 p-0 text-base"
                                          disabled={savingId === attempt.id}
                                          aria-pressed={active}
                                          aria-label={`Reakce ${emoji}`}
                                          onClick={() =>
                                            patchAttempt(s, { teacher_feedback_emoji: active ? null : emoji })
                                          }
                                        >
                                          {emoji}
                                        </Button>
                                      );
                                    })}
                                  </div>
                                  <div className="flex justify-end">
                                    <GradingFeedbackSuggestionButton
                                      onRequest={() => suggestFeedback(s)}
                                      onSuggestion={(text) => setDrafts((current) => ({ ...current, [attempt.id]: text }))}
                                      disabled={savingId === attempt.id}
                                    />
                                  </div>
                                  <Textarea
                                    rows={3}
                                    placeholder="Slovní hodnocení pro žáka…"
                                    value={drafts[attempt.id] ?? ""}
                                    onChange={(e) =>
                                      setDrafts((prev) => ({ ...prev, [attempt.id]: e.target.value }))
                                    }
                                  />
                                  <div className="flex items-center gap-2">
                                    <Button
                                      size="sm"
                                      disabled={savingId === attempt.id}
                                      onClick={() =>
                                        patchAttempt(s, {
                                          teacher_feedback_text: (drafts[attempt.id] ?? "").trim() || null,
                                        })
                                      }
                                    >
                                      {savingId === attempt.id ? (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Save className="mr-1.5 h-3.5 w-3.5" />
                                      )}
                                      Uložit hodnocení
                                    </Button>
                                    {attempt.teacher_feedback_at && (
                                      <span className="text-[11px] text-muted-foreground">
                                        Naposledy {new Date(attempt.teacher_feedback_at).toLocaleString("cs-CZ")}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {(assignment.lesson_id || assignment.worksheet_id) && (
              <Collapsible open={statsOpen} onOpenChange={setStatsOpen}>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg border border-border p-3 text-left text-sm font-semibold hover:bg-muted/40"
                  >
                    {statsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    Silné a slabé stránky
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-3">
                  <AssignmentDifficultyStats
                    assignmentId={assignment.id}
                    lessonId={assignment.lesson_id}
                    lessonSource={assignment.lesson_source}
                    worksheetId={assignment.worksheet_id}
                    studentIds={studentIds}
                  />
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AssignmentDetailDialog;
