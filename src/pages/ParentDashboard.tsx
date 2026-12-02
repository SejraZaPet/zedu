import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { readLessonCompletions } from "@/lib/lesson-completion";
import { bestActivityResults, bestAttemptsBy } from "@/lib/best-results";
import { User, BookOpen, ClipboardList, CheckCircle2, Clock, Plus, Trash2, KeyRound, MessageCircle, Mail, BellOff, FolderOpen, GraduationCap } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ChildScheduleWidget from "@/components/parent/ChildScheduleWidget";
import ChildProgressWidget from "@/components/parent/ChildProgressWidget";
import ChildUpcomingAssignmentsWidget from "@/components/parent/ChildUpcomingAssignmentsWidget";
import RecognitionWidget from "@/components/behavior/RecognitionWidget";
import ChildAlertsPanel from "@/components/alerts/ChildAlertsPanel";
import ParentClassStoriesFeed from "@/components/class-stories/ParentClassStoriesFeed";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ExamTypeBadge } from "@/components/assignments/ExamTypeBadge";

interface StudentInfo {
  id: string;
  first_name: string;
  last_name: string;
  school: string;
  year: number | null;
  email: string | null;
}

interface StudentStats {
  completedLessons: number;
  totalScore: number;
  totalMaxScore: number;
  assignments: { id: string; title: string; status: string; score: number | null; max_score: number | null; exam_type: string | null }[];
}

const getInitials = (first: string, last: string) =>
  `${(first || "").charAt(0)}${(last || "").charAt(0)}`.toUpperCase() || "?";

const ParentDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [stats, setStats] = useState<Record<string, StudentStats>>({});
  const [loading, setLoading] = useState(true);
  const [childCode, setChildCode] = useState("");
  const [linking, setLinking] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [emailNotifEnabled, setEmailNotifEnabled] = useState<boolean | null>(null);

  const [pendingChildCode, setPendingChildCode] = useState<string | null>(null);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    const { data: links } = await supabase
      .from("parent_student_links" as any)
      .select("student_id")
      .eq("parent_id", user.id);

    const studentIds = ((links as any[]) || []).map((l) => l.student_id);
    if (studentIds.length === 0) {
      setStudents([]);
      setStats({});
      setLoading(false);
      // Detect unlinked child_code from registration
      try {
        const pending = window.localStorage.getItem("Bezli:pending_child_code");
        if (pending) {
          setPendingChildCode(pending);
          toast({
            title: "Propojení dítěte se nezdařilo",
            description: `Kód ${pending} se nepodařilo propojit s žádným žákem. Zadejte kód znovu.`,
            variant: "destructive",
          });
        }
      } catch { /* ignore */ }
      return;
    }

    // Successfully linked — clear any stale flag
    try { window.localStorage.removeItem("Bezli:pending_child_code"); } catch { /* ignore */ }
    setPendingChildCode(null);

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, school, year, email")
      .in("id", studentIds);

    if (profiles) setStudents(profiles as StudentInfo[]);

    const statsMap: Record<string, StudentStats> = {};
    await Promise.all(studentIds.map(async (sid) => {
      const [completionsRes, activityRes, attemptsRes] = await Promise.all([
        readLessonCompletions([sid]),
        supabase.from("student_activity_results").select("lesson_id, activity_index, score, max_score, completed_at").eq("user_id", sid),
        supabase.from("assignment_attempts")
          .select("id, status, score, max_score, assignment_id, submitted_at, assignments(title, exam_type)")
          .eq("student_id", sid)
          .order("started_at", { ascending: false }),
      ]);

      const bestActivities = [...new Set((activityRes.data ?? []).map((row: any) => row.lesson_id))].flatMap((lessonId) =>
        [...bestActivityResults((activityRes.data ?? []).filter((row: any) => row.lesson_id === lessonId) as any).values()],
      );
      const totalScore = bestActivities.reduce((s: number, r: any) => s + (r.score ?? 0), 0);
      const totalMaxScore = bestActivities.reduce((s: number, r: any) => s + (r.max_score ?? 0), 0);
      const bestAssignments = [...bestAttemptsBy((attemptsRes.data ?? []) as any[], (attempt: any) => attempt.assignment_id).values()];

      statsMap[sid] = {
        completedLessons: completionsRes.data?.length ?? 0,
        totalScore,
        totalMaxScore,
        assignments: bestAssignments.map((a: any) => ({
          id: a.id,
          title: a.assignments?.title ?? "Úloha",
          status: a.status,
          score: a.score,
          max_score: a.max_score,
          exam_type: a.assignments?.exam_type ?? null,
        })),
      };
    }));
    setStats(statsMap);
    setLoading(false);
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    loadAll();
    supabase
      .from("profiles")
      .select("parent_email_notifications")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setEmailNotifEnabled((data as any)?.parent_email_notifications !== false);
      });
  }, [authLoading, user, navigate]);

  const handleLinkChild = async () => {
    if (!user) return;
    const code = childCode.trim().toUpperCase();
    if (!code) return;
    setLinking(true);
    try {
      // Propojení vzniká výhradně na serveru (ověřený kód žáka) – přímý zápis
      // do parent_student_links je z bezpečnostních důvodů zakázaný.
      const { data: linked, error } = await supabase
        .rpc("link_parent_by_student_code" as any, { _code: code });

      if (error) {
        if (/neexistuje/i.test(error.message)) {
          toast({ title: "Žák nenalezen", description: `Kód ${code} neodpovídá žádnému žáku.`, variant: "destructive" });
          return;
        }
        throw error;
      }

      const profile = (linked as any[])?.[0];
      toast({
        title: "Dítě přidáno",
        description: profile
          ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() + " byl propojen s vaším účtem."
          : "Dítě bylo propojeno s vaším účtem.",
      });
      setChildCode("");
      setAddOpen(false);
      await loadAll();
    } catch (e: any) {
      toast({ title: "Chyba", description: e.message, variant: "destructive" });
    } finally {
      setLinking(false);
    }
  };

  const handleUnlinkChild = async (studentId: string) => {
    if (!user) return;
    if (!confirm("Opravdu odebrat dítě z vašeho přehledu?")) return;
    const { error } = await supabase
      .from("parent_student_links" as any)
      .delete()
      .eq("parent_id", user.id)
      .eq("student_id", studentId);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Odebráno" });
      await loadAll();
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <SiteHeader />
        <main className="flex-1 flex items-center justify-center" style={{ paddingTop: "calc(70px + 1.5rem)" }}>
          <p className="text-muted-foreground">Načítání...</p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 container mx-auto px-4 pb-16" style={{ paddingTop: "calc(70px + 1.5rem)" }}>
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-2">
              Rodičovský přehled 👨‍👩‍👧
            </h1>
            <p className="text-muted-foreground">
              Sledujte výsledky a pokrok vašeho dítěte (pouze náhled)
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="outline" onClick={() => navigate("/rodic/akademie")} className="gap-2">
              <GraduationCap className="w-4 h-4" />
              Bezli Akademie
            </Button>
            <Button variant="outline" onClick={() => navigate("/rodic/zpravy")} className="gap-2">
              <MessageCircle className="w-4 h-4" />
              Zprávy učitelům
            </Button>
            <Button onClick={() => setAddOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Přidat dítě
            </Button>
        </div>

        {emailNotifEnabled !== null && (
          <div className={`mb-6 flex items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
            emailNotifEnabled
              ? "border-primary/20 bg-primary/5 text-foreground"
              : "border-border bg-muted/30 text-muted-foreground"
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              {emailNotifEnabled ? <Mail className="w-4 h-4 shrink-0 text-primary" /> : <BellOff className="w-4 h-4 shrink-0" />}
              <span className="truncate">
                Emailové notifikace: <strong className="font-semibold">{emailNotifEnabled ? "zapnuto" : "vypnuto"}</strong>
                <span className="hidden sm:inline"> — dostáváte zprávy o nových úkolech a výsledcích vašeho dítěte.</span>
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/profil")} className="shrink-0">
              Změnit v profilu
            </Button>
          </div>
        )}
        </div>

        {pendingChildCode && students.length === 0 && (
          <div className="mb-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 text-sm">
              <p className="font-semibold text-destructive">Propojení dítěte se nezdařilo</p>
              <p className="text-muted-foreground">
                Kód <strong>{pendingChildCode}</strong> se při registraci nepodařilo propojit s žádným žákem. Zadejte kód znovu.
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" onClick={() => { setChildCode(pendingChildCode); setAddOpen(true); }}>
                Zadat kód znovu
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  try { window.localStorage.removeItem("Bezli:pending_child_code"); } catch { /* ignore */ }
                  setPendingChildCode(null);
                }}
              >
                Zavřít
              </Button>
            </div>
          </div>
        )}


        {students.length > 0 && (
          <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChildScheduleWidget
              studentIds={students.map((s) => s.id)}
              studentNames={Object.fromEntries(
                students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim() || "Dítě"]),
              )}
            />
            <ChildProgressWidget
              studentIds={students.map((s) => s.id)}
              studentNames={Object.fromEntries(
                students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim() || "Dítě"]),
              )}
            />
            <div className="lg:col-span-2">
              <ChildUpcomingAssignmentsWidget
                studentIds={students.map((s) => s.id)}
                studentNames={Object.fromEntries(
                  students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim() || "Dítě"]),
                )}
              />
            </div>
            {students.map((s) => (
              <RecognitionWidget
                key={`rec-${s.id}`}
                studentId={s.id}
                studentName={`${s.first_name} ${s.last_name}`.trim() || "Dítě"}
                title="Uznání od učitele"
              />
            ))}
            <ChildAlertsPanel studentIds={students.map((s) => s.id)} />
            <ParentClassStoriesFeed studentIds={students.map((s) => s.id)} />
          </div>
        )}


        {students.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-12 text-center">
            <User className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">
              Žádné propojené dítě
            </h2>
            <p className="text-muted-foreground mb-4">
              Klikněte na „Přidat dítě" a zadejte kód žáka (ZAK-XXXX), který obdržíte od školy.
            </p>
            <Button onClick={() => setAddOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Přidat dítě
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {students.map((student) => {
              const s = stats[student.id];
              const successPct = s && s.totalMaxScore > 0
                ? Math.round((s.totalScore / s.totalMaxScore) * 100)
                : null;
              const hasOwnEmail = !!(student.email && !student.email.endsWith("@bezli-student.cz"));
              return (
                <div key={student.id} className="bg-card border border-border rounded-xl p-5 shadow-sm flex flex-col">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="font-heading font-semibold text-primary">
                        {getInitials(student.first_name, student.last_name)}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-heading text-lg font-bold text-foreground truncate">
                        {student.first_name} {student.last_name}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {student.school || "—"} · {student.year ? `${student.year}. ročník` : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <div className="bg-muted/40 rounded-lg p-3">
                      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span className="text-xs">Lekce</span>
                      </div>
                      <p className="font-heading text-xl font-bold text-foreground">
                        {s?.completedLessons ?? 0}
                      </p>
                    </div>
                    <div className="bg-muted/40 rounded-lg p-3">
                      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="text-xs">Úspěšnost</span>
                      </div>
                      <p className="font-heading text-xl font-bold text-foreground">
                        {successPct !== null ? `${successPct} %` : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mb-4 flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <ClipboardList className="w-3.5 h-3.5 text-muted-foreground" />
                      <h4 className="text-xs font-semibold text-foreground uppercase tracking-wide">
                        Zadané úlohy
                      </h4>
                    </div>
                    {!s?.assignments?.length ? (
                      <p className="text-sm text-muted-foreground">Žádné úlohy.</p>
                    ) : (
                      <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                        {s.assignments.slice(0, 4).map((a) => {
                          const isDone = a.status === "submitted" || a.status === "graded";
                          return (
                            <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 bg-card">
                              <div className="flex items-center gap-2 min-w-0">
                                {isDone ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                )}
                                <span className="text-xs text-foreground truncate">{a.title}</span>
                                <ExamTypeBadge examType={a.exam_type} className="shrink-0" />
                              </div>
                              <div className="text-xs text-muted-foreground shrink-0">
                                {isDone
                                  ? (a.max_score ? `${a.score ?? 0}/${a.max_score}` : "✓")
                                  : a.status === "in_progress" ? "…" : "—"}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                    {!hasOwnEmail ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={async () => {
                          if (!confirm(`Resetovat heslo pro ${student.first_name} ${student.last_name}?`)) return;
                          const { data, error } = await supabase.functions.invoke("parent-reset-child-password", {
                            body: { childId: student.id },
                          });
                          if (error || !data?.newPassword) {
                            toast({
                              title: "Chyba",
                              description: error?.message || data?.error || "Nepodařilo se resetovat heslo.",
                              variant: "destructive",
                            });
                          } else {
                            toast({
                              title: "Heslo resetováno",
                              description: `Nové heslo: ${data.newPassword}`,
                              duration: 15000,
                            });
                          }
                        }}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Resetovat heslo
                      </Button>
                    ) : <span />}
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => navigate(`/portfolio/${student.id}`)}
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Portfolio dítěte
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleUnlinkChild(student.id)}
                      className="text-red-500 hover:bg-red-500/10 gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Odebrat
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Přidat dítě</DialogTitle>
            <DialogDescription>
              Zadejte kód žáka (formát ZAK-XXXX), který obdržíte od školy.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Input
              value={childCode}
              onChange={(e) => setChildCode(e.target.value.toUpperCase())}
              placeholder="ZAK-AB12"
              className="font-mono uppercase"
              onKeyDown={(e) => { if (e.key === "Enter") handleLinkChild(); }}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Zrušit</Button>
            <Button onClick={handleLinkChild} disabled={linking || !childCode.trim()}>
              {linking ? "Přidávám…" : "Přidat dítě"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SiteFooter />
    </div>
  );
};

export default ParentDashboard;
