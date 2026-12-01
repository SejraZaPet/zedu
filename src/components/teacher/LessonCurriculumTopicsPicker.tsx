import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { BookMarked, Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { loadTopicsForSubject, type SubjectTopic } from "@/lib/curriculum-topics";
import {
  groupLinkedTopics,
  otherPlacementSubjects,
  suggestTopicsForSubject,
  normalizeTopicTitle,
  type LinkedCurriculumTopic,
  type TopicSuggestion,
} from "@/lib/curriculum-suggestions";

interface Props {
  /** Lekce učebnice (vazba přes lesson_curriculum_coverage). */
  lessonId?: string;
  /** Optional: ID of the teacher_textbook containing this lesson. If omitted, resolved from lesson row. */
  textbookId?: string;
  /** Plán hodiny (vazba přes lesson_plan_curriculum_coverage). */
  lessonPlanId?: string;
  /** Předmět – pokud není zadán, dohledá se z učebnice lekce. */
  subject?: string;
  /** Názvy předmětů všech umístění lekce (jen učitelská lekce) – pro návrhy ŠVP. */
  placementSubjects?: string[];
}

/** Načte všechna propojená témata lekce i s ŠVP, ke kterému patří (RLS omezí na dostupná). */
async function loadLinkedTopics(ids: string[]): Promise<LinkedCurriculumTopic[]> {
  if (ids.length === 0) return [];
  const { data: t, error } = await supabase
    .from("curriculum_topics")
    .select("id, title, curriculum_plan_id")
    .in("id", ids);
  if (error) throw error;
  const rows = (t as { id: string; title: string; curriculum_plan_id: string }[] | null) ?? [];
  const planIds = [...new Set(rows.map((r) => r.curriculum_plan_id))];
  const plans = new Map<string, { title: string; subject: string; teacher_id: string }>();
  if (planIds.length) {
    const { data: p, error: pErr } = await supabase
      .from("teacher_curriculum_plans")
      .select("id, title, subject, teacher_id")
      .in("id", planIds);
    if (pErr) throw pErr;
    for (const r of (p as { id: string; title: string; subject: string; teacher_id: string }[] | null) ?? []) {
      plans.set(r.id, r);
    }
  }
  return rows.map((r) => {
    const pl = plans.get(r.curriculum_plan_id);
    return {
      id: r.id,
      title: r.title,
      planId: r.curriculum_plan_id,
      planTitle: (pl?.title || "").trim(),
      planSubject: pl?.subject ?? "",
      teacherId: pl?.teacher_id ?? null,
    };
  });
}

/**
 * Multi-select autocomplete for tagging a lesson (or a lesson plan) with ŠVP topics.
 * Nabízí témata ze VŠECH ŠVP učitele k danému předmětu a u každého uvádí,
 * ze kterého ŠVP pochází.
 */
export default function LessonCurriculumTopicsPicker({
  lessonId,
  textbookId,
  lessonPlanId,
  subject: subjectProp,
  placementSubjects,
}: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [topics, setTopics] = useState<SubjectTopic[]>([]);
  const [planCount, setPlanCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [linked, setLinked] = useState<Map<string, LinkedCurriculumTopic>>(new Map());
  const [candidatesBySubject, setCandidatesBySubject] = useState<Map<string, SubjectTopic[]>>(new Map());
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  /** Témata převzatá z návrhu v této relaci (topicId → popis původu). */
  const [adopted, setAdopted] = useState<Map<string, string>>(new Map());
  const [applying, setApplying] = useState<string | null>(null);
  const isLessonMode = !lessonPlanId && !!lessonId;

  const targetId = lessonPlanId ?? lessonId ?? null;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user || !targetId) return;
      setLoading(true);
      setLoadError(null);
      try {
        // 1) Resolve subject.
        let subj: string | null = subjectProp?.trim() || null;
        if (!subj && lessonId) {
          let tbId = textbookId;
          if (!tbId) {
            const { data: lessonRow } = await supabase
              .from("teacher_textbook_lessons")
              .select("textbook_id")
              .eq("id", lessonId)
              .maybeSingle();
            tbId = (lessonRow as { textbook_id: string } | null)?.textbook_id ?? undefined;
          }
          if (tbId) {
            const { data: tb } = await supabase
              .from("teacher_textbooks")
              .select("subject")
              .eq("id", tbId)
              .maybeSingle();
            subj = (tb as { subject: string } | null)?.subject ?? null;
          }
        }
        if (cancelled) return;
        setSubject(subj);

        // 2) Témata ze všech ŠVP učitele k předmětu
        const res = subj ? await loadTopicsForSubject(user.id, subj) : { topics: [], planCount: 0 };

        // 3) Existing coverage for this target
        let cov: { curriculum_topic_id: string }[] | null = null;
        if (lessonPlanId) {
          const r = await supabase
            .from("lesson_plan_curriculum_coverage")
            .select("curriculum_topic_id")
            .eq("lesson_plan_id", targetId);
          if (r.error) throw r.error;
          cov = r.data;
        } else {
          const r = await supabase
            .from("lesson_curriculum_coverage")
            .select("curriculum_topic_id")
            .eq("lesson_id", targetId);
          if (r.error) throw r.error;
          cov = r.data;
        }
        const covIds = new Set(
          ((cov as { curriculum_topic_id: string }[] | null) ?? []).map((r) => r.curriculum_topic_id),
        );

        let linkedRows: LinkedCurriculumTopic[] = [];
        if (!lessonPlanId) linkedRows = await loadLinkedTopics([...covIds]);

        if (cancelled) return;
        setTopics(res.topics);
        setPlanCount(res.planCount);
        setSelectedIds(covIds);
        setLinked(new Map(linkedRows.map((l) => [l.id, l])));
      } catch (e: unknown) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [user, textbookId, lessonId, lessonPlanId, subjectProp, targetId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) => t.title.toLowerCase().includes(q) || t.planTitle.toLowerCase().includes(q),
    );
  }, [topics, query]);

  const selectedTopics = useMemo(
    () => topics.filter((t) => selectedIds.has(t.id)),
    [topics, selectedIds],
  );

  // Všechna propojená témata lekce (i z jiných předmětů), seskupená podle ŠVP.
  const linkedList = useMemo(() => {
    const out: LinkedCurriculumTopic[] = [];
    for (const id of selectedIds) {
      const l = linked.get(id);
      if (l) out.push(l);
      else {
        const t = topics.find((x) => x.id === id);
        if (t) out.push({ id: t.id, title: t.title, planId: t.planId, planTitle: t.planTitle, planSubject: subject ?? "", teacherId: user?.id ?? null });
      }
    }
    return out;
  }, [selectedIds, linked, topics, subject, user]);
  const linkedGroups = useMemo(() => groupLinkedTopics(linkedList), [linkedList]);
  const otherSubjectLinked = useMemo(() => {
    const cur = new Set(topics.map((t) => t.id));
    return linkedList.filter((l) => !cur.has(l.id));
  }, [linkedList, topics]);

  const otherSubjects = useMemo(
    () => (isLessonMode ? otherPlacementSubjects(placementSubjects ?? [], subject) : []),
    [isLessonMode, placementSubjects, subject],
  );
  const otherSubjectsKey = otherSubjects.map(normalizeTopicTitle).join("|");

  useEffect(() => {
    if (!user || !isLessonMode || otherSubjects.length === 0) return;
    let cancelled = false;
    (async () => {
      const next = new Map<string, SubjectTopic[]>();
      for (const s of otherSubjects) {
        try {
          const res = await loadTopicsForSubject(user.id, s);
          next.set(normalizeTopicTitle(s), res.topics);
        } catch {
          next.set(normalizeTopicTitle(s), []);
        }
      }
      if (!cancelled) setCandidatesBySubject(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLessonMode, otherSubjectsKey]);

  const suggestions = useMemo(() => {
    if (!user) return [] as { subject: string; items: TopicSuggestion[] }[];
    return otherSubjects
      .map((s) => ({
        subject: s,
        items: suggestTopicsForSubject({
          subject: s,
          teacherId: user.id,
          linked: linkedList,
          candidates: candidatesBySubject.get(normalizeTopicTitle(s)) ?? [],
          dismissed,
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [user, otherSubjects, linkedList, candidatesBySubject, dismissed]);

  const applySuggestions = async (group: { subject: string; items: TopicSuggestion[] }) => {
    if (!lessonId) return;
    setApplying(group.subject);
    try {
      const rows = group.items.map((s) => ({ lesson_id: lessonId, curriculum_topic_id: s.topic.id }));
      const { error } = await supabase
        .from("lesson_curriculum_coverage")
        .upsert(rows, { onConflict: "lesson_id,curriculum_topic_id", ignoreDuplicates: true });
      if (error) throw error;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        group.items.forEach((s) => next.add(s.topic.id));
        return next;
      });
      setLinked((prev) => {
        const next = new Map(prev);
        group.items.forEach((s) =>
          next.set(s.topic.id, {
            id: s.topic.id,
            title: s.topic.title,
            planId: s.topic.planId,
            planTitle: s.topic.planTitle,
            planSubject: group.subject,
            teacherId: s.topic.teacherId ?? null,
          }),
        );
        return next;
      });
      setAdopted((prev) => {
        const next = new Map(prev);
        group.items.forEach((s) =>
          next.set(
            s.topic.id,
            `Převzato podle tématu „${s.source.title}“ (ŠVP ${s.source.planTitle || s.source.planSubject})`,
          ),
        );
        return next;
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast({ title: "Navržená témata se nepodařilo uložit", description: msg, variant: "destructive" });
    } finally {
      setApplying(null);
    }
  };

  const showPlanTitle = planCount > 1;

  const toggle = async (topicId: string) => {
    if (!targetId) return;
    setSaving(topicId);
    try {
      if (selectedIds.has(topicId)) {
        let error: { message: string } | null = null;
        if (lessonPlanId) {
          const r = await supabase
            .from("lesson_plan_curriculum_coverage")
            .delete()
            .eq("lesson_plan_id", targetId)
            .eq("curriculum_topic_id", topicId);
          error = r.error;
        } else {
          const r = await supabase
            .from("lesson_curriculum_coverage")
            .delete()
            .eq("lesson_id", targetId)
            .eq("curriculum_topic_id", topicId);
          error = r.error;
        }
        if (error) throw error;
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(topicId);
          return next;
        });
        setAdopted((prev) => {
          if (!prev.has(topicId)) return prev;
          const next = new Map(prev);
          next.delete(topicId);
          return next;
        });
      } else {
        let error: { message: string } | null = null;
        if (lessonPlanId) {
          const r = await supabase
            .from("lesson_plan_curriculum_coverage")
            .insert({ lesson_plan_id: targetId, curriculum_topic_id: topicId });
          error = r.error;
        } else {
          const r = await supabase
            .from("lesson_curriculum_coverage")
            .upsert(
              { lesson_id: targetId, curriculum_topic_id: topicId },
              { onConflict: "lesson_id,curriculum_topic_id", ignoreDuplicates: true },
            );
          error = r.error;
        }
        if (error) throw error;
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.add(topicId);
          return next;
        });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast({ title: "Chyba", description: msg, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1.5">
        <BookMarked className="w-4 h-4 text-primary" />
        Témata ŠVP
        {subject && <span className="text-xs text-muted-foreground font-normal">({subject})</span>}
      </Label>

      {loading ? (
        <div className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Načítání témat…
        </div>
      ) : loadError ? (
        <p className="text-xs text-destructive">Témata ŠVP se nepodařilo načíst: {loadError}</p>
      ) : !subject && linkedList.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {lessonPlanId ? "Nejprve vyberte předmět plánu." : "Nelze určit předmět učebnice."}
        </p>
      ) : topics.length === 0 && linkedList.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Zatím nemáte témata ŠVP pro předmět <span className="font-medium">{subject}</span>.{" "}
          <a href="/ucitel/svp" className="underline text-primary hover:opacity-80">
            Doplnit v ŠVP
          </a>
        </p>
      ) : (
        <>
          {isLessonMode ? (
            <div className="space-y-1.5 min-h-[28px]" data-testid="linked-curriculum-topics">
              {linkedGroups.length === 0 ? (
                <span className="text-xs text-muted-foreground">Žádné téma zatím nevybráno.</span>
              ) : (
                linkedGroups.map((g) => (
                  <div key={g.key} className="space-y-1">
                    {(linkedGroups.length > 1 || showPlanTitle) && (
                      <p className="text-[11px] text-muted-foreground">ŠVP: {g.label}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {g.topics.map((t) => {
                        const origin = adopted.get(t.id);
                        return (
                          <Badge
                            key={t.id}
                            variant="secondary"
                            className="gap-1 pl-2 pr-1 py-0.5"
                            title={origin ?? `${t.title} · ${g.label}`}
                          >
                            <span className="max-w-[220px] truncate">{t.title}</span>
                            {origin && (
                              <span className="text-[10px] uppercase tracking-wide rounded bg-primary/10 text-primary px-1">
                                převzato
                              </span>
                            )}
                            <button
                              type="button"
                              className="hover:text-destructive rounded-sm min-w-[24px] min-h-[24px] inline-flex items-center justify-center"
                              onClick={() => toggle(t.id)}
                              aria-label={`Odebrat téma ${t.title}`}
                              disabled={saving === t.id}
                            >
                              {saving === t.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                            </button>
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
              {linkedGroups.length > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  Odebrání tématu platí pro celou lekci (všechna umístění).
                </p>
              )}
            </div>
          ) : (
          <div className="flex flex-wrap gap-1.5 min-h-[28px]">
            {selectedTopics.length === 0 ? (
              <span className="text-xs text-muted-foreground">Žádné téma zatím nevybráno.</span>
            ) : (
              selectedTopics.map((t) => (
                <Badge
                  key={t.id}
                  variant="secondary"
                  className="gap-1 pl-2 pr-1 py-0.5"
                  title={showPlanTitle ? `${t.title} · ${t.planTitle}` : t.title}
                >
                  <span className="max-w-[220px] truncate">
                    {t.title}
                    {showPlanTitle && (
                      <span className="text-muted-foreground"> · {t.planTitle}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="hover:text-destructive rounded-sm"
                    onClick={() => toggle(t.id)}
                    aria-label={`Odebrat téma ${t.title}`}
                    disabled={saving === t.id}
                  >
                    {saving === t.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <X className="w-3 h-3" />
                    )}
                  </button>
                </Badge>
              ))
            )}
          </div>
          )}

          <Popover modal open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-between h-8 text-xs"
                role="combobox"
                aria-expanded={open}
              >
                <span className="text-muted-foreground">Přidat / upravit témata ŠVP…</span>
                <ChevronsUpDown className="w-3.5 h-3.5 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-2" align="start">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Hledat téma…"
                className="h-8 text-sm mb-2"
                autoFocus
              />
              <div className="max-h-64 overflow-y-auto space-y-0.5">
                {filtered.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2 text-center">
                    Žádné odpovídající téma.
                  </p>
                ) : (
                  filtered.map((t) => {
                    const isSelected = selectedIds.has(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggle(t.id)}
                        disabled={saving === t.id}
                        className="w-full flex items-center gap-2 text-left text-sm rounded-md px-2 py-1.5 hover:bg-muted transition-colors"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border"
                          }`}
                        >
                          {saving === t.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : isSelected ? (
                            <Check className="w-3 h-3" />
                          ) : null}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block truncate">{t.title}</span>
                          {showPlanTitle && (
                            <span className="block text-[11px] text-muted-foreground truncate">
                              ŠVP: {t.planTitle}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
                {isLessonMode && otherSubjectLinked.length > 0 && (
                  <div className="pt-2 mt-1 border-t" data-testid="other-subject-linked">
                    <p className="text-[11px] font-medium text-muted-foreground px-2 pb-1">
                      Propojeno z jiných předmětů
                    </p>
                    {otherSubjectLinked.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggle(t.id)}
                        disabled={saving === t.id}
                        className="w-full flex items-center gap-2 text-left text-sm rounded-md px-2 py-1.5 hover:bg-muted transition-colors"
                      >
                        <span className="w-4 h-4 rounded border flex items-center justify-center shrink-0 bg-primary border-primary text-primary-foreground">
                          {saving === t.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block truncate">{t.title}</span>
                          <span className="block text-[11px] text-muted-foreground truncate">
                            ŠVP: {t.planSubject}{t.planTitle ? ` · ${t.planTitle}` : ""}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </>
      )}

      {isLessonMode &&
        suggestions.map((g) => (
          <div
            key={g.subject}
            role="status"
            className="rounded-md border border-primary/30 bg-primary/5 p-2 space-y-2"
            data-testid="curriculum-suggestion"
          >
            <p className="text-xs">
              Navržená témata ŠVP pro předmět <span className="font-medium">{g.subject}</span>:{" "}
              {g.items.map((i) => i.topic.title).join(", ")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                className="min-h-[44px] sm:min-h-0"
                disabled={applying === g.subject}
                onClick={() => applySuggestions(g)}
              >
                {applying === g.subject && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Použít navržená témata ŠVP
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-[44px] sm:min-h-0"
                onClick={() =>
                  setDismissed((prev) => new Set(prev).add(normalizeTopicTitle(g.subject)))
                }
              >
                Ignorovat
              </Button>
            </div>
          </div>
        ))}
    </div>
  );
}
