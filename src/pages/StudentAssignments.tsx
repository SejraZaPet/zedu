import { assignmentKind, canSubmitNow, isSubmittable } from "@/lib/assignment-kind";
import CheatsheetAllowedBadge from "@/components/assignments/CheatsheetAllowedBadge";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { assignmentStatus } from "@/lib/assignment-status";
import { isPlanWithoutContent, planLessons } from "@/lib/planned-assignment";
import PlanPrepareButton from "@/components/assignments/PlanPrepareButton";
import { materialContentLabel } from "@/lib/assignment-content";
import { loadStudentAssignmentAttempts } from "@/lib/student-assignment-attempts";
import { AssignmentStatusGroups, AssignmentStatusCard } from "@/components/assignments/AssignmentStatusGroups";
import { bestAttempt } from "@/lib/best-results";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loader2, Clock, CheckCircle2, Play, RotateCcw, Lock, Monitor } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { ExamTypeBadge } from "@/components/assignments/ExamTypeBadge";
import { assignmentDescriptionToText } from "@/lib/assignment-description";
import { latestFeedbackAttempt, type FeedbackAttempt } from "@/lib/assignment-feedback";

interface AssignmentWithAttempt {
  id: string;
  title: string;
  description: string;
  settings?: unknown;
  worksheet_id?: string | null;
  deadline: string | null;
  max_attempts: number;
  status: string;
  exam_type: string | null;
  lockdown_mode?: boolean;
  attempts: (FeedbackAttempt & {
    id: string;
    attempt_number: number;
    status: string;
    score: number | null;
    max_score: number | null;
    progress: { currentIndex: number; completed: number[] };
  })[];
}

const StudentAssignments = () => {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<AssignmentWithAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAssignments();
  }, []);

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate("/auth"); return; }

      // Get published assignments the student can see
      const { data: assignmentsData } = await supabase
        .from("assignments" as any)
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });

      if (!assignmentsData) { setAssignments([]); setLoading(false); return; }

      // Get student's attempts
      const attemptsData = await loadStudentAssignmentAttempts(user.id, (assignmentsData as any[]).map((a) => a.id));

      const attemptsByAssignment: Record<string, any[]> = {};
      (attemptsData as any[] || []).forEach((a: any) => {
        if (!attemptsByAssignment[a.assignment_id]) attemptsByAssignment[a.assignment_id] = [];
        attemptsByAssignment[a.assignment_id].push(a);
      });

      setAssignments((assignmentsData as any[]).map((a: any) => ({
        ...a,
        attempts: (attemptsByAssignment[a.id] || []).sort((x: any, y: any) => x.attempt_number - y.attempt_number),
      })));
    } catch (e: any) {
      toast({ title: "Chyba", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getAssignmentStatus = (a: AssignmentWithAttempt) => {
    const inProgress = a.attempts.find((att) => att.status === "in_progress");
    if (inProgress) return "in_progress";
    const submitted = a.attempts.filter((att) => att.status === "submitted");
    if (submitted.length >= a.max_attempts) return "completed";
    if (submitted.length > 0 && submitted.length < a.max_attempts) return "can_retry";
    return "not_started";
  };

  const isDeadlinePassed = (deadline: string | null) => deadline ? new Date(deadline) < new Date() : false;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="flex-1 container mx-auto px-4 pt-24 md:pt-28 pb-8 max-w-3xl">
        <h1 className="text-2xl font-bold mb-1">Moje úlohy</h1>
        <p className="text-sm text-muted-foreground mb-6">Zadané úlohy a testy</p>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : assignments.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>Zatím nemáš žádné zadané úlohy.</p>
          </div>
        ) : (
          <AssignmentStatusGroups items={assignments.filter((a) => assignmentKind(a.settings) !== "announcement")} storageKey="assignment-groups:student" statusOf={(a) => assignmentStatus(a, a.attempts)} renderItem={(a, visualStatus) => {
              if (!isSubmittable(a.settings)) return (
                <AssignmentStatusCard status={visualStatus} title={a.title} onOpen={() => navigate(`/student/ulohy/${a.id}`)}
                  actions={<Button className="assignment-card-action" size="sm" onClick={() => navigate(`/student/ulohy/${a.id}`)}>Otevřít</Button>}>
                  {a.description && <p className="line-clamp-2 text-sm">{assignmentDescriptionToText(a.description)}</p>}
                  {assignmentKind(a.settings) === "material" && (a.worksheet_id || ((a.settings as any)?.worksheets?.length ?? 0) > 0) && (
                    <span className="inline-flex w-fit rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground" data-testid="material-available-badge">K dispozici – neodevzdává se</span>
                  )}
                  {assignmentKind(a.settings) === "material" && materialContentLabel(a) && (
                    <p className="text-xs text-muted-foreground">{materialContentLabel(a)}</p>
                  )}
                </AssignmentStatusCard>
              );
              const status = getAssignmentStatus(a);
              const deadlinePassed = !canSubmitNow(a);
              const best = bestAttempt(a.attempts);
              const bestScore = best?.score ?? 0;
              const bestMaxScore = best?.max_score ?? 0;
              const inProgress = a.attempts.find((att) => att.status === "in_progress");

              return (
                <AssignmentStatusCard status={visualStatus} title={a.title} onOpen={() => navigate(`/student/ulohy/${a.id}`)}>
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          
                          <ExamTypeBadge examType={a.exam_type} />
                          <CheatsheetAllowedBadge settings={a.settings} />
                          {latestFeedbackAttempt(a.attempts) && <Badge variant="secondary">Nová zpětná vazba</Badge>}
                        </div>
                        {a.description && (
                          <p className="line-clamp-2 text-sm text-muted-foreground">
                            {assignmentDescriptionToText(a.description)}
                          </p>
                        )}
                        <div className="assignment-card-meta flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                          {a.deadline && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(a.deadline).toLocaleDateString("cs")}
                            </span>
                          )}
                          {a.exam_type !== "ustni" && !isPlanWithoutContent(a) && (
                            <span>
                              {a.attempts.filter((att) => att.status === "submitted").length}/{a.max_attempts} pokusů
                            </span>
                          )}
                          {bestMaxScore > 0 && a.exam_type !== "ustni" && (
                            <span className="font-medium">Nejlepší: {bestScore}/{bestMaxScore}</span>
                          )}
                        </div>
                        {inProgress && a.exam_type !== "ustni" && (
                          <Progress
                            value={inProgress.progress?.completed?.length ? (inProgress.progress.completed.length / (a.max_attempts || 1)) * 100 : 0}
                            className="h-1.5"
                          />
                        )}
                      </div>
                      <div>
                        {isPlanWithoutContent(a) ? (
                          <div className="flex flex-col items-start gap-2 sm:items-end">
                            <Badge variant="outline" className="text-xs">Naplánováno · zatím nic k odevzdání</Badge>
                            <div className="flex flex-wrap gap-2">
                              <PlanPrepareButton lessons={planLessons(a)} />
                              <Button className="assignment-card-action" size="sm" variant="ghost" onClick={() => navigate(`/student/ulohy/${a.id}`)}>Otevřít</Button>
                            </div>
                          </div>
                        ) : a.exam_type === "ustni" ? (
                          <Badge variant="outline" className="text-xs">Pouze pokyny</Badge>
                        ) : a.exam_type === "digitalni" && status !== "completed" && !deadlinePassed ? (
                          <Button className="assignment-card-action" size="sm" onClick={() => navigate(`/student/ulohy/${a.id}`)}>
                            <Monitor className="w-3.5 h-3.5 mr-1" /> Spustit test
                            {a.lockdown_mode && <Lock className="w-3 h-3 ml-1" />}
                          </Button>
                        ) : (
                          <>
                            {status === "in_progress" && !deadlinePassed && (
                              <Button className="assignment-card-action" size="sm" onClick={() => navigate(`/student/ulohy/${a.id}`)}>
                                <Play className="w-3.5 h-3.5 mr-1" /> Pokračovat
                              </Button>
                            )}
                            {status === "can_retry" && !deadlinePassed && (
                              <Button className="assignment-card-action" size="sm" variant="outline" onClick={() => navigate(`/student/ulohy/${a.id}`)}>
                                <RotateCcw className="w-3.5 h-3.5 mr-1" /> Nový pokus
                              </Button>
                            )}
                            {status === "not_started" && !deadlinePassed && (
                              <Button className="assignment-card-action" size="sm" onClick={() => navigate(`/student/ulohy/${a.id}`)}>
                                <Play className="w-3.5 h-3.5 mr-1" /> Začít
                              </Button>
                            )}
                            {(status === "completed" || deadlinePassed) && (
                              <Button className="assignment-card-action" size="sm" variant="ghost" onClick={() => navigate(`/student/ulohy/${a.id}`)}>
                                Zobrazit
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                </AssignmentStatusCard>
              );
            }} />
        )}
      </main>
      <SiteFooter />
    </div>
  );
};

export default StudentAssignments;
