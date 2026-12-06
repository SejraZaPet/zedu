import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useSubjects } from "@/hooks/useSubjects";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PresentationEditorDialog from "@/components/admin/PresentationEditorDialog";
import { themeIdFromSlides } from "@/lib/presentation-themes";
import TextbookGradeGroups from "@/components/admin/TextbookGradeGroups";
import TextbookList from "@/components/admin/TextbookList";
import CreateTextbookDialog from "@/components/admin/CreateTextbookDialog";
import CreateFromTemplateDialog from "@/components/admin/CreateFromTemplateDialog";
import SaveAsTemplateDialog from "@/components/admin/SaveAsTemplateDialog";
import ImportTextbookFileDialog from "@/components/admin/ImportTextbookFileDialog";
import { createOwnTextbookLessons } from "@/lib/own-textbook-lessons";
import { formatStudentName } from "@/lib/student-name";
import { sortTopicLessons } from "@/lib/topic-lesson-order";
import TeacherTextbookLessonEditorSheet from "@/components/teacher/TeacherTextbookLessonEditorSheet";
import ShareContentDialog from "@/components/sharing/ShareContentDialog";
import type { Block } from "@/lib/textbook-config";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";

import {
  BookOpen, Users, ArrowLeft, Copy, Eye, FolderOpen, ChevronRight,
  Pencil, Trash2, Plus, FileText, Play, Sparkles, BookmarkPlus,
  MoreVertical, Archive, ArchiveRestore,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { blocksToSlides } from "@/lib/blocks-to-slides";
import { usePresentationLauncher } from "@/hooks/usePresentationLauncher";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ReviewButton from "@/components/sharing/ReviewButton";
import CoursePathMap from "@/components/textbook/CoursePathMap";
import { LANGUAGE_OPTIONS, DIFFICULTY_OPTIONS } from "@/lib/content-shares";
import { useAuth } from "@/contexts/AuthContext";
import { softDeleteTextbook } from "@/lib/textbook-trash";
import { ownTextbooksOr } from "@/lib/demo-seed-textbooks";
import LessonPreviewDialog from "@/components/admin/LessonPreviewDialog";
import ActivityStartModeToggle from "@/components/live/ActivityStartModeToggle";


interface Textbook {
  id: string;
  title: string;
  description: string;
  subject: string;
  access_code: string;
  visibility: string;
  created_at: string;
  updated_at?: string;
  archived?: boolean;
  order_index?: number;
  copied_from_textbook_id?: string | null;
  language?: string | null;
  difficulty_level?: string | null;
  is_demo_seed?: boolean;
}


interface Enrollment {
  id: string;
  student_id: string;
  enrolled_at: string;
  profiles: { first_name: string; last_name: string; email: string } | null;
}

interface LessonItem {
  id: string;
  title: string;
  sort_order: number;
  status: string;
  blocks: Block[];
  source: "textbook_lessons" | "teacher_textbook_lessons";
  topic_id?: string;
  hero_image_url?: string | null;
  scheduled_publish_at?: string | null;
  presentation_slides?: any[] | null;
}

interface TopicItem {
  id: string;
  title: string;
  sort_order: number;
  grade?: number;
  lessons: LessonItem[];
}

interface GradeGroup {
  grade: number;
  label: string;
  topics: TopicItem[];
}

const TeacherTextbooks = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { textbookId } = useParams<{ textbookId?: string }>();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { data: subjects } = useSubjects(true);
  const [textbooks, setTextbooks] = useState<Textbook[]>([]);
  const [trashedTextbooks, setTrashedTextbooks] = useState<Textbook[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ id: string; title: string } | null>(null);
  const [createFromTemplateOpen, setCreateFromTemplateOpen] = useState(false);
  const [saveAsTemplateOpen, setSaveAsTemplateOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Detail view
  const [selectedTextbook, setSelectedTextbook] = useState<Textbook | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [gradeGroups, setGradeGroups] = useState<GradeGroup[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  // Vybraný ročník pro Mapu lekcí (null = ještě neurčeno)
  const [mapGrade, setMapGrade] = useState<number | null>(null);

  // Lesson editor sheet
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deletingLesson, setDeletingLesson] = useState<LessonItem | null>(null);

  // Textbook-level actions
  const [renameTextbookOpen, setRenameTextbookOpen] = useState(false);
  const [renameTextbookTitle, setRenameTextbookTitle] = useState("");
  const [renameTextbookLanguage, setRenameTextbookLanguage] = useState<string>("cs");
  const [renameTextbookDifficulty, setRenameTextbookDifficulty] = useState<string>("none");
  const [deleteTextbookOpen, setDeleteTextbookOpen] = useState(false);


  // Import file dialog
  const [importOpen, setImportOpen] = useState(false);

  // Create lesson dialog
  const [createLessonOpen, setCreateLessonOpen] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonTopicId, setNewLessonTopicId] = useState<string>("");

  // Topic management
  const [createTopicOpen, setCreateTopicOpen] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicGrade, setNewTopicGrade] = useState<number>(0);
  const [editingTopic, setEditingTopic] = useState<{ id: string; title: string; grade?: number } | null>(null);

  // Presentation editor (extracted to hook)
  const {
    presentationLesson, setPresentationLesson,
    pendingSlides, setPendingSlides,
    generatedSlides,
    editingSlideIndex, setEditingSlideIndex,
    existingSession, setExistingSession,
    pendingLaunchData, setPendingLaunchData,
    hasSavedPresentation,
    openEditor, launchLiveSession, launchNew, quickLaunch, showProjector,
    savePresentationRow,
  } = usePresentationLauncher();

  /**
   * ČÁST 5 – lekce bez slidů, ale s propojenou samostatnou prezentací:
   * nabídneme pokračování v propojené prezentaci, nebo klasické vytvoření nové.
   */
  const [linkedPresentationChoice, setLinkedPresentationChoice] =
    useState<{ lesson: any; presentationId: string; presentationTitle: string } | null>(null);

  /**
   * FÁZE 3 – jeden klik: snímky se tiše vygenerují/aktualizují z obsahu lekce,
   * vznikne živá relace a otevře se projektor. Ptáme se jen na běžící relaci.
   */
  const handleOpenPresentation = async (lesson: any) => {
    await quickLaunch(lesson);
  };




  const fetchTextbooks = async () => {
    if (!user) {
      setTextbooks([]);
      setTrashedTextbooks([]);
      setLoading(false);
      return;
    }
    // Demo adds shared read-only seed books; regular accounts remain owner-scoped.
    const ownerFilter = await ownTextbooksOr(user.id);
    // Smazané učebnice (deleted_at) se zobrazují jen v Koši.
    const [{ data }, { data: trashed }] = await Promise.all([
      supabase
        .from("teacher_textbooks")
        .select("*")
        .or(ownerFilter)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true }),
      supabase
        .from("teacher_textbooks")
        .select("*")
        .eq("teacher_id", user.id)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .order("id", { ascending: true }),
    ]);
    if (data) setTextbooks(data as Textbook[]);
    setTrashedTextbooks((trashed ?? []) as Textbook[]);
    setLoading(false);
  };

  useEffect(() => {
    if (authLoading) return;
    fetchTextbooks();
  }, [authLoading, user?.id]);

  const fetchDetail = useCallback(async (tb: Textbook) => {
    setDetailLoading(true);

    if (tb.is_demo_seed) {
      const { data, error } = await supabase.from("teacher_textbook_lessons")
        .select("id, title, blocks, sort_order, status, hero_image_url")
        .eq("textbook_id", tb.id).order("sort_order");
      setEnrollments([]);
      setGradeGroups([{ grade: 0, label: "Lekce", topics: [{
        id: tb.id, title: "Lekce", sort_order: 0,
        lessons: (data ?? []).map((lesson) => ({ ...lesson, blocks: (lesson.blocks ?? []) as unknown as Block[], source: "teacher_textbook_lessons" as const })),
      }] }]);
      if (error) toast({ title: "Lekce se nepodařilo načíst", description: "Zkuste učebnici otevřít znovu.", variant: "destructive" });
      setDetailLoading(false);
      return;
    }

    // Load enrollments
    const { data: enrollData } = await supabase
      .from("teacher_textbook_enrollments")
      .select("id, student_id, enrolled_at, profiles(first_name, last_name, email)")
      .eq("textbook_id", tb.id)
      .order("enrolled_at", { ascending: false });
    if (enrollData) setEnrollments(enrollData as unknown as Enrollment[]);

    // Load grade structure. POZOR: učebnice může mít předmět, který nemá
    // v katalogu textbook_subjects definované ročníky (nebo tam vůbec není).
    // Témata se pak musí zobrazit i tak – jinak insert „zmizí“.
    const matchedSubject = subjects?.find(s => s.slug === tb.subject);

    const { data: topics } = await supabase
      .from("textbook_topics")
      .select("*")
      .eq("subject", tb.subject)
      .order("sort_order");

    const topicIds = (topics ?? []).map((t: any) => t.id);
    let tbLessons: any[] = [];
    if (topicIds.length > 0) {
      const { data } = await supabase
        .from("textbook_lessons")
        .select("*")
        .in("topic_id", topicIds)
        .order("sort_order");
      tbLessons = data ?? [];
    }

    // Load lessons placed via lesson_placements
    const { data: placementData } = await supabase
      .from("lesson_placements")
          .select("*, teacher_textbook_lessons(id, title, status, blocks, sort_order, hero_image_url, scheduled_publish_at, presentation_slides)")
      .eq("subject_slug", tb.subject);

    const buildTopic = (t: any, gradeNumber: number | null): TopicItem => {
      const topicLessons: LessonItem[] = tbLessons
        .filter((l: any) => l.topic_id === t.id)
        .map((l: any) => ({
          id: l.id,
          title: l.title,
          sort_order: l.sort_order ?? 0,
          status: l.status ?? "draft",
          blocks: (l.blocks as Block[]) ?? [],
          source: "textbook_lessons" as const,
          topic_id: t.id,
          hero_image_url: l.hero_image_url ?? null,
          scheduled_publish_at: l.scheduled_publish_at ?? null,
           presentation_slides: l.presentation_slides ?? null,
        }));

      const placedLessons: LessonItem[] = (placementData ?? [])
        .filter((p: any) =>
          p.topic_id === t.id &&
          (gradeNumber === null || p.grade_number === gradeNumber) &&
          p.teacher_textbook_lessons)
        .map((p: any) => ({
          id: p.teacher_textbook_lessons.id,
          title: p.teacher_textbook_lessons.title,
          sort_order: p.teacher_textbook_lessons.sort_order ?? 0,
          status: p.teacher_textbook_lessons.status ?? "draft",
          blocks: (p.teacher_textbook_lessons.blocks as Block[]) ?? [],
          source: "teacher_textbook_lessons" as const,
          topic_id: t.id,
          hero_image_url: p.teacher_textbook_lessons.hero_image_url ?? null,
          scheduled_publish_at: p.teacher_textbook_lessons.scheduled_publish_at ?? null,
           presentation_slides: p.teacher_textbook_lessons.presentation_slides ?? null,
        }));

      const allLessons = [...topicLessons];
      for (const pl of placedLessons) {
        if (!allLessons.some(l => l.id === pl.id)) allLessons.push(pl);
      }

      return { id: t.id, title: t.title, sort_order: t.sort_order ?? 0, grade: typeof t.grade === "number" ? t.grade : 0, lessons: sortTopicLessons(allLessons) };
    };

    const knownGrades = matchedSubject?.grades ?? [];
    const groups: GradeGroup[] = knownGrades.map(g => ({
      grade: g.grade_number,
      label: g.label,
      topics: (topics ?? [])
        .filter((t: any) => t.grade === g.grade_number)
        .map((t: any) => buildTopic(t, g.grade_number)),
    }));

    // Témata, jejichž ročník není v katalogu (nebo předmět ročníky vůbec nemá)
    const knownNumbers = new Set(knownGrades.map(g => g.grade_number));
    const orphanTopics = (topics ?? []).filter((t: any) => !knownNumbers.has(t.grade));
    if (orphanTopics.length > 0) {
      const byGrade = new Map<number, any[]>();
      for (const t of orphanTopics) {
        const key = typeof t.grade === "number" ? t.grade : 0;
        byGrade.set(key, [...(byGrade.get(key) ?? []), t]);
      }
      // "Bez ročníku" (0) vždy na konec seznamu skupin
      const orphanKey = (g: number) => (g === 0 ? Number.MAX_SAFE_INTEGER : g);
      for (const [grade, list] of [...byGrade.entries()].sort((a, b) => orphanKey(a[0]) - orphanKey(b[0]))) {
        groups.push({
          grade,
          label: knownGrades.length === 0
            ? (grade > 0 ? `${grade}. ročník` : "Bez ročníku")
            : (grade > 0 ? `${grade}. ročník (mimo strukturu předmětu)` : "Bez ročníku"),
          topics: list.map((t: any) => buildTopic(t, null)),
        });
      }
    }

    setGradeGroups(groups);
    setDetailLoading(false);
  }, [subjects, toast]);

  // Výchozí ročník mapy: z URL (?rocnik=, předává stránka Předmět/Třída),
  // jinak první ročník, který v učebnici reálně obsahuje lekce.
  useEffect(() => {
    const available = gradeGroups.filter((g) => g.topics.some((t) => t.lessons.length > 0));
    if (available.length === 0) {
      setMapGrade(null);
      return;
    }
    const fromUrl = Number(searchParams.get("rocnik"));
    const match = available.find((g) => g.grade === fromUrl);
    setMapGrade((match ?? available[0]).grade);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeGroups]);

  useEffect(() => {
    if (!textbookId || textbooks.length === 0) return;
    const match = textbooks.find((tb) => tb.id === textbookId);
    if (match && selectedTextbook?.id !== match.id) {
      setSelectedTextbook(match);
      fetchDetail(match);
    }
  }, [textbookId, textbooks, selectedTextbook?.id, fetchDetail]);

  const openDetail = useCallback(async (tb: Textbook) => {
    setSelectedTextbook(tb);
    navigate(`/ucitel/ucebnice/${tb.id}`);
    fetchDetail(tb);
  }, [fetchDetail, navigate]);

  const refreshDetail = useCallback(() => {
    if (selectedTextbook) fetchDetail(selectedTextbook);
  }, [selectedTextbook, fetchDetail]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "Zkopírováno", description: `Kód ${code} zkopírován do schránky.` });
  };

  // === Lesson actions ===
  const openLessonEditor = async (lesson: LessonItem) => {
    setEditingLesson({ ...lesson });
    setEditorOpen(true);
  };

  const confirmDeleteLesson = async () => {
    if (!deletingLesson) return;
    const table = deletingLesson.source;
    const { error } = await supabase.from(table).delete().eq("id", deletingLesson.id);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Lekce smazána" });
      refreshDetail();
    }
    setDeletingLesson(null);
  };

  // === Textbook-level actions ===
  const handleRenameTextbook = async () => {
    if (!selectedTextbook || !renameTextbookTitle.trim()) return;
    const difficulty = renameTextbookDifficulty === "none" ? null : renameTextbookDifficulty;
    const update: any = {
      title: renameTextbookTitle.trim(),
      language: renameTextbookLanguage,
      difficulty_level: difficulty,
    };
    const { error } = await supabase
      .from("teacher_textbooks")
      .update(update)
      .eq("id", selectedTextbook.id);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Učebnice upravena" });
      setSelectedTextbook({
        ...selectedTextbook,
        title: renameTextbookTitle.trim(),
        language: renameTextbookLanguage,
        difficulty_level: difficulty,
      });
      setRenameTextbookOpen(false);
      fetchTextbooks();
    }
  };


  const handleArchiveTextbook = async () => {
    if (!selectedTextbook) return;
    const { error } = await supabase
      .from("teacher_textbooks")
      .update({ archived: true } as any)
      .eq("id", selectedTextbook.id);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Učebnice archivována" });
      setSelectedTextbook(null);
      navigate("/ucitel/ucebnice");
      fetchTextbooks();
    }
  };

  const handleDeleteTextbook = async () => {
    if (!selectedTextbook) return;
    // Soft delete – učebnice se přesune do Koše (30 dní obnovitelná).
    const { error } = await softDeleteTextbook(selectedTextbook.id, selectedTextbook.title);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Učebnice přesunuta do koše", description: "Najdete ji v sekci Koš, obnovit lze do 30 dnů." });
      setDeleteTextbookOpen(false);
      setSelectedTextbook(null);
      navigate("/ucitel/ucebnice");
      fetchTextbooks();
    }
  };

  // === Topic CRUD ===
  const handleCreateTopic = async () => {
    if (!newTopicTitle.trim() || !selectedTextbook) return;
    setSaving(true);

    const { data: existingTopics } = await supabase
      .from("textbook_topics")
      .select("sort_order")
      .eq("subject", selectedTextbook.subject)
      .eq("grade", newTopicGrade)
      .order("sort_order", { ascending: false })
      .limit(1);

    const nextOrder = existingTopics && existingTopics.length > 0 ? (existingTopics[0] as any).sort_order + 1 : 0;

    const { data: inserted, error } = await supabase.from("textbook_topics").insert({
      title: newTopicTitle.trim(),
      subject: selectedTextbook.subject,
      grade: newTopicGrade,
      sort_order: nextOrder,
    }).select("id");

    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else if (!inserted || inserted.length === 0) {
      // Insert prošel, ale řádek se nevrátil (typicky RLS) – nehlásit falešný úspěch.
      toast({
        title: "Téma se nepodařilo uložit",
        description: "Nemáte oprávnění vytvořit téma v tomto předmětu. Kontaktujte správce.",
        variant: "destructive",
      });
    } else {
      toast({ title: "Téma vytvořeno" });
      setNewTopicTitle("");
      setCreateTopicOpen(false);
      refreshDetail();
    }
    setSaving(false);
  };

  const handleDeleteTopic = async (topicId: string, lessonCount: number) => {
    const msg = lessonCount > 0
      ? `Toto téma obsahuje ${lessonCount} lekcí. Opravdu jej chcete odstranit?`
      : "Opravdu smazat toto téma?";
    if (!confirm(msg)) return;
    const { error } = await supabase.from("textbook_topics").delete().eq("id", topicId);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Téma smazáno" });
      refreshDetail();
    }
  };

  const handleUpdateTopic = async () => {
    if (!editingTopic || !editingTopic.title.trim() || !selectedTextbook) return;
    const { data: current } = await supabase
      .from("textbook_topics")
      .select("grade")
      .eq("id", editingTopic.id)
      .maybeSingle();
    const original = current as { grade: number | null } | null;
    const newGrade = editingTopic.grade ?? 0;

    const patch: Record<string, unknown> = { title: editingTopic.title.trim(), grade: newGrade };


    // Při přesunu do jiné ročníkové skupiny dej téma na konec cílové skupiny
    if (original && (original.grade ?? 0) !== newGrade) {
      const { data: last } = await supabase
        .from("textbook_topics")
        .select("sort_order")
        .eq("subject", selectedTextbook.subject)
        .eq("grade", newGrade)
        .order("sort_order", { ascending: false })
        .limit(1);
      patch.sort_order = last && last.length > 0 ? ((last[0] as any).sort_order ?? 0) + 1 : 0;
    }

    const { error } = await supabase.from("textbook_topics")
      .update(patch)
      .eq("id", editingTopic.id);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Téma upraveno" });
      setEditingTopic(null);
      refreshDetail();
    }
  };


  // === Create lesson ===
  const handleCreateLesson = async () => {
    if (!newLessonTitle.trim() || !newLessonTopicId || !selectedTextbook) return;
    const topic = gradeGroups.flatMap(g => g.topics.map(t => ({ ...t, g: g.grade }))).find(t => t.id === newLessonTopicId);
    setSaving(true);
    try {
      await createOwnTextbookLessons({
        textbookId: selectedTextbook.id,
        subjectSlug: selectedTextbook.subject,
        topicId: newLessonTopicId,
        grade: (topic as any)?.grade ?? topic?.g ?? 0,
      }, [{ title: newLessonTitle, blocks: [] }]);
      toast({ title: "Lekce vytvořena" });
      setNewLessonTitle("");
      setCreateLessonOpen(false);
      refreshDetail();
    } catch (err: any) {
      toast({ title: "Chyba", description: err?.message ?? "Lekci se nepodařilo uložit.", variant: "destructive" });
    }
    setSaving(false);
  };

  // All topics flat for select
  const allTopics = gradeGroups.flatMap(g =>
    g.topics.map(t => ({ ...t, gradeLabel: g.label }))
  );

  /**
   * Přesun jedné lekce do jiného tématu (funguje pro importované i učitelské lekce).
   * Vrací chybovou zprávu, nebo null při úspěchu.
   */
  const moveLessonToTopic = async (
    lesson: any,
    targetTopicId: string,
    targetGrade: number | undefined,
    sortOrder: number,
  ): Promise<string | null> => {
    if (lesson.source === "textbook_lessons") {
      const { error } = await supabase
        .from("textbook_lessons")
        .update({ topic_id: targetTopicId, sort_order: sortOrder })
        .eq("id", lesson.id);
      return error ? error.message : null;
    }
    const { error } = await supabase
      .from("lesson_placements")
      .update({ topic_id: targetTopicId, grade_number: targetGrade ?? 1 })
      .eq("lesson_id", lesson.id)
      .eq("subject_slug", selectedTextbook?.subject ?? "")
      .eq("topic_id", lesson.topic_id ?? "");
    if (error) return error.message;
    await supabase.from("teacher_textbook_lessons").update({ sort_order: sortOrder }).eq("id", lesson.id);
    return null;
  };

  /** Sloučení témat: přesune všechny lekce a zdrojové téma smaže. */
  const handleMergeTopics = async (sourceTopic: any, targetTopicId: string) => {
    const targetTopic = allTopics.find((t) => t.id === targetTopicId);
    if (!targetTopic || sourceTopic.id === targetTopicId) return;

    let order = targetTopic.lessons.length;
    for (const lesson of sourceTopic.lessons) {
      const err = await moveLessonToTopic(lesson, targetTopicId, targetTopic.grade, order);
      if (err) {
        toast({ title: "Sloučení se nepovedlo", description: err, variant: "destructive" });
        refreshDetail();
        return;
      }
      order += 1;
    }

    const { error: delError } = await supabase.from("textbook_topics").delete().eq("id", sourceTopic.id);
    if (delError) {
      toast({
        title: "Lekce přesunuty, téma se nepodařilo smazat",
        description: delError.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Témata sloučena",
        description: `${sourceTopic.lessons.length} lekcí přesunuto do „${targetTopic.title}".`,
      });
    }
    refreshDetail();
  };

  /** Sloučení lekcí: bloky zdrojové lekce se připojí za cílovou, zdrojová se smaže. */
  const handleMergeLessons = async (targetLesson: any, sourceLessonId: string) => {
    const allLessons = gradeGroups.flatMap((g) => g.topics.flatMap((t) => t.lessons));
    const sourceLesson = allLessons.find((l) => l.id === sourceLessonId);
    if (!sourceLesson || sourceLesson.id === targetLesson.id) return;

    const mergedBlocks = [
      ...((targetLesson.blocks as any[]) ?? []),
      ...((sourceLesson.blocks as any[]) ?? []),
    ];

    const { error: updError } = await supabase
      .from(targetLesson.source as any)
      .update({ blocks: mergedBlocks as any })
      .eq("id", targetLesson.id);
    if (updError) {
      toast({ title: "Sloučení se nepovedlo", description: updError.message, variant: "destructive" });
      return;
    }

    const { error: delError } = await supabase
      .from(sourceLesson.source as any)
      .delete()
      .eq("id", sourceLesson.id);
    if (delError) {
      toast({
        title: "Obsah spojen, původní lekci nelze smazat",
        description: delError.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Lekce sloučeny", description: `„${sourceLesson.title}" je nyní součástí „${targetLesson.title}".` });
    }
    refreshDetail();
  };

  // === DETAIL VIEW ===
  if (selectedTextbook?.is_demo_seed) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <main className="flex-1 container mx-auto px-4 pt-28 pb-12 max-w-4xl">
          <Button variant="ghost" size="sm" className="mb-4 gap-2" onClick={() => { setSelectedTextbook(null); navigate("/ucitel/ucebnice"); }}>
            <ArrowLeft className="w-4 h-4" /> Zpět na učebnice
          </Button>
          <div><Badge variant="secondary">Ukázková učebnice</Badge></div>
          <h1 className="mt-3 font-heading text-2xl font-bold break-words">{selectedTextbook.title}</h1>
          {selectedTextbook.description && <p className="mt-2 text-muted-foreground">{selectedTextbook.description}</p>}
          <h2 className="mt-8 mb-3 font-heading text-lg font-semibold">Lekce</h2>
          {detailLoading ? <p className="text-muted-foreground">Načítání obsahu…</p> : (
            <ul className="divide-y divide-border">
              {gradeGroups.flatMap((g) => g.topics.flatMap((t) => t.lessons)).map((lesson) => (
                <li key={lesson.id} className="py-4 flex items-center justify-between gap-3">
                  <span className="min-w-0 break-words font-medium">{lesson.title}</span>
                  <LessonPreviewDialog title={lesson.title} heroImageUrl={lesson.hero_image_url ?? null} blocks={lesson.blocks} />
                </li>
              ))}
            </ul>
          )}
        </main>
        <SiteFooter />
      </div>
    );
  }
  if (selectedTextbook) {
    const matchedSubject = subjects?.find(s => s.slug === selectedTextbook.subject);
    const totalLessons = gradeGroups.reduce((sum, g) =>
      sum + g.topics.reduce((s, t) => s + t.lessons.length, 0), 0
    );

    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl" style={{ paddingTop: "calc(70px + 3rem)" }}>
          <Button variant="ghost" size="sm" onClick={() => {
            setSelectedTextbook(null);
            const returnTo = searchParams.get("return_to");
            navigate(returnTo ? decodeURIComponent(returnTo) : "/ucitel/ucebnice");
          }} className="mb-4 gap-2">
            <ArrowLeft className="w-4 h-4" /> Zpět na učebnice
          </Button>

          <div className="flex max-sm:flex-col max-sm:gap-3 items-start justify-between mb-6">
            <div className="min-w-0 max-sm:w-full">
              <h1 className="font-heading text-2xl font-bold break-words">{selectedTextbook.title}</h1>
              {matchedSubject && (
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: matchedSubject.color }} />
                  <span className="text-muted-foreground text-sm">{matchedSubject.label}</span>
                </div>
              )}
              {selectedTextbook.description && <p className="text-sm mt-2">{selectedTextbook.description}</p>}
            </div>
            <div className="flex max-sm:flex-wrap items-center gap-2 [&>button]:max-sm:min-h-10 [&>button]:max-sm:min-w-10">
              <ReviewButton
                originalId={selectedTextbook.copied_from_textbook_id ?? null}
                kind="textbook"
                targetTitle={selectedTextbook.title}
              />
              <Button size="sm" variant="outline" onClick={() => setSaveAsTemplateOpen(true)} className="gap-1">
                <BookmarkPlus className="w-4 h-4" /> Uložit jako šablonu
              </Button>

              <div className="bg-card border border-border rounded-lg px-3 py-2 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Kód:</span>
                <span className="font-mono font-bold text-primary">{selectedTextbook.access_code}</span>
                <Button size="sm" variant="ghost" className="h-6 w-6 p-0 max-sm:h-10 max-sm:w-10" aria-label="Kopírovat kód" onClick={() => copyCode(selectedTextbook.access_code)}>
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-9 w-9 p-0 max-sm:h-10 max-sm:w-10" aria-label="Další akce">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => {
                    setRenameTextbookTitle(selectedTextbook.title);
                    setRenameTextbookLanguage(selectedTextbook.language ?? "cs");
                    setRenameTextbookDifficulty(selectedTextbook.difficulty_level ?? "none");
                    setRenameTextbookOpen(true);
                  }}>
                    <Pencil className="w-4 h-4 mr-2" /> Upravit
                  </DropdownMenuItem>

                  {selectedTextbook.archived ? (
                    <DropdownMenuItem onClick={async () => {
                      const { error } = await supabase.from("teacher_textbooks").update({ archived: false } as any).eq("id", selectedTextbook.id);
                      if (error) toast({ title: "Chyba", description: error.message, variant: "destructive" });
                      else { toast({ title: "Učebnice obnovena" }); setSelectedTextbook({ ...selectedTextbook, archived: false }); fetchTextbooks(); }
                    }}>
                      <ArchiveRestore className="w-4 h-4 mr-2" /> Obnovit
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onClick={handleArchiveTextbook}>
                      <Archive className="w-4 h-4 mr-2" /> Archivovat
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTextbookOpen(true)}>
                    <Trash2 className="w-4 h-4 mr-2" /> Smazat učebnici
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Vizuální mapa lekcí – filtrováno podle ročníku */}
          {!detailLoading && (() => {
            const available = gradeGroups.filter((g) => g.topics.some((t) => t.lessons.length > 0));
            if (available.length === 0) return null;
            const activeGrade = mapGrade ?? available[0].grade;
            const activeGroup = gradeGroups.find((g) => g.grade === activeGrade) ?? available[0];
            const mapItems = activeGroup.topics.flatMap((t) =>
              t.lessons.map((l) => ({ id: l.id, title: l.title, groupLabel: t.title }))
            );
            const lessonCount = (g: GradeGroup) =>
              g.topics.reduce((s, t) => s + t.lessons.length, 0);
            return (
              <div>
                {available.length > 1 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {available.map((g) => (
                      <button
                        key={g.grade}
                        type="button"
                        onClick={() => setMapGrade(g.grade)}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-200 border ${
                          activeGrade === g.grade
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                        }`}
                      >
                        {g.grade === 0 ? "Bez ročníku" : g.label} · {lessonCount(g)}
                      </button>
                    ))}
                  </div>
                )}
                <CoursePathMap
                  title="Mapa lekcí"
                  description="Přehled pořadí lekcí, jak jimi žák projde. Kliknutím otevřete editor lekce."
                  items={mapItems}
                  maxListHeight={380}
                  onSelect={(id) => {
                    const lesson = gradeGroups
                      .flatMap((g) => g.topics.flatMap((t) => t.lessons))
                      .find((l) => l.id === id);
                    if (lesson) openLessonEditor(lesson);
                  }}
                />
              </div>
            );
          })()}

          {/* Structure */}

          <div className="bg-card border border-border rounded-xl p-4 sm:p-6 mb-6">
            <div className="flex max-sm:flex-col max-sm:items-stretch max-sm:gap-3 items-center justify-between mb-4">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" /> Struktura učebnice
                <Badge variant="secondary" className="text-xs">{totalLessons} lekcí</Badge>
              </h2>
              <div className="flex max-sm:flex-wrap gap-2 [&>button]:max-sm:min-h-10 [&>button]:max-sm:min-w-10">
                <Button size="sm" variant="outline" onClick={() => {
                  const firstGrade = matchedSubject?.grades[0]?.grade_number ?? 1;
                  setNewTopicGrade(firstGrade);
                  setNewTopicTitle("");
                  setCreateTopicOpen(true);
                }}>
                  <Plus className="w-4 h-4 mr-1" /> Téma
                </Button>
                {allTopics.length > 0 && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                      <FileText className="w-4 h-4 mr-1" /> Importovat soubor
                    </Button>
                    <Button size="sm" onClick={() => {
                      setNewLessonTitle("");
                      setNewLessonTopicId(allTopics[0]?.id ?? "");
                      setCreateLessonOpen(true);
                    }}>
                      <Plus className="w-4 h-4 mr-1" /> Lekce
                    </Button>
                  </>
                )}
              </div>
            </div>

            {detailLoading ? (
              <p className="text-sm text-muted-foreground">Načítání obsahu...</p>
            ) : gradeGroups.length === 0 ? (
              <p className="text-sm text-muted-foreground">Žádná struktura. Přidejte témata a lekce.</p>
            ) : (
              <>
              <div className="mb-3"><ActivityStartModeToggle /></div>
              <TextbookGradeGroups
                gradeGroups={gradeGroups}
                subjects={subjects?.map(s => s) || []}
                selectedTextbook={selectedTextbook}
                onEditLesson={openLessonEditor}
                onDeleteLesson={(lesson) => setDeletingLesson(lesson)}
                onAddLesson={(topicId) => { setNewLessonTopicId(topicId); setCreateLessonOpen(true); }}
                onEditTopic={(topic) => setEditingTopic(topic)}
                onDeleteTopic={handleDeleteTopic}
                onOpenPresentation={handleOpenPresentation}
                onEditPresentation={openEditor}
                onOpenWorksheet={async (lesson, generate) => {
                  const lessonType: "global" | "teacher" =
                    lesson.source === "textbook_lessons" ? "global" : "teacher";
                  const params = new URLSearchParams();
                  params.set("from_lesson", lesson.id);
                  params.set("from_lesson_type", lessonType);
                  params.set("return_to", `/ucitel/ucebnice/${selectedTextbook?.id ?? ""}`);
                  if (generate) params.set("generate", "1");
                  navigate(`/ucitel/pracovni-listy?${params.toString()}`);
                }}
                onPreviewLesson={() => {}}
                onReorderLessons={async (topicId, ordered) => {
                  // Optimistic update
                  setGradeGroups((prev) => prev.map((g) => ({
                    ...g,
                    topics: g.topics.map((t) => t.id === topicId ? { ...t, lessons: ordered.map((l, i) => ({ ...l, sort_order: i })) } : t),
                  })));
                  // Persist
                  const results = await Promise.all(ordered.map((lesson, i) => {
                    return supabase.from(lesson.source).update({ sort_order: i }).eq("id", lesson.id).select("id");
                  }));
                  const failed = results.filter((r) => r.error || !r.data?.length).length;
                  if (failed > 0) {
                    toast({ title: "Pořadí se nepodařilo uložit celé", description: `${failed} z ${ordered.length} lekcí si původní pořadí ponechá. Zkuste to prosím znovu.`, variant: "destructive" });
                  } else {
                    toast({ title: "Pořadí uloženo" });
                  }
                }}
                onMoveLesson={async (lesson, targetTopicId) => {
                  const targetTopic = allTopics.find((t) => t.id === targetTopicId);
                  if (!targetTopic) return;
                  const err = await moveLessonToTopic(
                    lesson,
                    targetTopicId,
                    targetTopic.grade,
                    targetTopic.lessons.length,
                  );
                  if (err) {
                    toast({ title: "Přesun se nepovedl", description: err, variant: "destructive" });
                    return;
                  }
                  toast({ title: "Lekce přesunuta", description: `${targetTopic.gradeLabel} — ${targetTopic.title}` });
                  refreshDetail();
                }}
                onMergeTopics={handleMergeTopics}
                onMergeLessons={handleMergeLessons}
                onReorderTopics={async (grade, ordered) => {

                  // Optimistic update
                  setGradeGroups((prev) => prev.map((g) => g.grade === grade ? { ...g, topics: ordered.map((t, i) => ({ ...t, sort_order: i })) } : g));
                  // Persist
                  await Promise.all(ordered.map((topic, i) => {
                    return supabase.from("textbook_topics").update({ sort_order: i }).eq("id", topic.id);
                  }));
                  toast({ title: "Pořadí témat uloženo" });
                }}
              />
              </>
            )}
          </div>

          {/* Enrolled students */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="font-heading text-lg font-semibold flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-primary" /> Zapsaní studenti ({enrollments.length})
            </h2>
            {enrollments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Zatím žádní studenti. Sdílejte kód učebnice.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {enrollments.map((e) => (
                  <div key={e.id} className="flex items-center justify-between text-sm border-b border-border pb-2">
                    <span>{formatStudentName({ ...e.profiles, student_id: e.student_id })}</span>
                    <span className="text-muted-foreground text-xs">{e.profiles?.email}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
        <SiteFooter />

        <TeacherTextbookLessonEditorSheet
          lesson={editingLesson}
          open={editorOpen}
          onOpenChange={(open) => {
            setEditorOpen(open);
            if (!open) setEditingLesson(null);
          }}
          onSaved={() => {
            setEditingLesson(null);
            refreshDetail();
          }}
        />

        {/* === Delete Confirmation === */}
        <AlertDialog open={!!deletingLesson} onOpenChange={(open) => { if (!open) setDeletingLesson(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Smazat lekci</AlertDialogTitle>
              <AlertDialogDescription>
                Opravdu chcete smazat lekci „{deletingLesson?.title}"? Tuto akci nelze vrátit zpět.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Zrušit</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeleteLesson} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Smazat
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* === Import file dialog === */}
        <ImportTextbookFileDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          topics={allTopics.map((t) => ({ id: t.id, title: t.title, gradeLabel: t.gradeLabel, grade: (t as any).grade ?? 0 }))}
          textbook={selectedTextbook ? { id: selectedTextbook.id, subject: selectedTextbook.subject } : undefined}
          defaultTopicId={allTopics[0]?.id}
          onImported={refreshDetail}
        />

        {/* === Create Topic Dialog === */}
        <Dialog open={createTopicOpen} onOpenChange={setCreateTopicOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nové téma</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Název tématu</Label>
                <Input value={newTopicTitle} onChange={(e) => setNewTopicTitle(e.target.value)} className="mt-1" placeholder="např. Hygiena v kuchyni" />
              </div>
              <div>
                <Label>Ročník</Label>
                <Select value={String(newTopicGrade)} onValueChange={(v) => setNewTopicGrade(Number(v))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Bez ročníku</SelectItem>
                    {(matchedSubject?.grades?.length ?? 0) > 0
                      ? matchedSubject!.grades.map(g => (
                        <SelectItem key={g.grade_number} value={String(g.grade_number)}>{g.label}</SelectItem>
                      ))
                      : [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                        <SelectItem key={n} value={String(n)}>{n}. ročník</SelectItem>
                      ))}
                  </SelectContent>


                </Select>
              </div>
              <Button onClick={handleCreateTopic} disabled={saving || !newTopicTitle.trim()} className="w-full">
                {saving ? "Vytvářím..." : "Vytvořit téma"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* === Edit Topic Dialog === */}
        <Dialog open={!!editingTopic} onOpenChange={(open) => { if (!open) setEditingTopic(null); }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Upravit téma</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Název tématu</Label>
                <Input value={editingTopic?.title ?? ""} onChange={(e) => setEditingTopic(editingTopic ? { ...editingTopic, title: e.target.value } : null)} className="mt-1" />
              </div>
              <div>
                <Label>Ročník</Label>
                <Select
                  value={String(editingTopic?.grade ?? 0)}
                  onValueChange={(v) => setEditingTopic(editingTopic ? { ...editingTopic, grade: Number(v) } : null)}
                >
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Bez ročníku</SelectItem>
                    {(matchedSubject?.grades?.length ?? 0) > 0
                      ? matchedSubject!.grades.map(g => (
                        <SelectItem key={g.grade_number} value={String(g.grade_number)}>{g.label}</SelectItem>
                      ))
                      : [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                        <SelectItem key={n} value={String(n)}>{n}. ročník</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateTopic} disabled={!editingTopic?.title.trim()} className="w-full">Uložit</Button>
            </div>
          </DialogContent>
        </Dialog>


        {/* === Create Lesson Dialog === */}
        <Dialog open={createLessonOpen} onOpenChange={setCreateLessonOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nová lekce</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Název lekce</Label>
                <Input value={newLessonTitle} onChange={(e) => setNewLessonTitle(e.target.value)} className="mt-1" placeholder="např. Úvod do hygieny" />
              </div>
              <div>
                <Label>Téma</Label>
                <Select value={newLessonTopicId} onValueChange={setNewLessonTopicId}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Vyberte téma" /></SelectTrigger>
                  <SelectContent>
                    {allTopics.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.gradeLabel} → {t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleCreateLesson} disabled={saving || !newLessonTitle.trim() || !newLessonTopicId} className="w-full">
                {saving ? "Vytvářím..." : "Vytvořit lekci"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* === Edit Textbook Dialog === */}
        <Dialog open={renameTextbookOpen} onOpenChange={setRenameTextbookOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Upravit učebnici</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Název učebnice</Label>
                <Input value={renameTextbookTitle} onChange={(e) => setRenameTextbookTitle(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Jazyk</Label>
                <Select value={renameTextbookLanguage} onValueChange={setRenameTextbookLanguage}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LANGUAGE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Obtížnost</Label>
                <Select value={renameTextbookDifficulty} onValueChange={setRenameTextbookDifficulty}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Nevyplněno (standardní)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nevyplněno (standardní)</SelectItem>
                    {DIFFICULTY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleRenameTextbook} disabled={!renameTextbookTitle.trim()} className="w-full">Uložit</Button>
            </div>
          </DialogContent>
        </Dialog>


        {/* === Delete Textbook Confirmation === */}
        <AlertDialog open={deleteTextbookOpen} onOpenChange={setDeleteTextbookOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Přesunout učebnici do koše</AlertDialogTitle>
              <AlertDialogDescription>
                Učebnice „{selectedTextbook?.title}" se přesune do koše. Zůstane tam 30 dnů a můžete ji kdykoli obnovit v sekci Koš.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Zrušit</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteTextbook} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Smazat
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <SaveAsTemplateDialog
          open={saveAsTemplateOpen}
          onOpenChange={setSaveAsTemplateOpen}
          textbookId={selectedTextbook.id}
          textbookTitle={selectedTextbook.title}
          subjectSlug={selectedTextbook.subject}
        />

        {/* ČÁST 5 – volba mezi propojenou samostatnou prezentací a novou */}
        <Dialog open={!!linkedPresentationChoice} onOpenChange={(o) => { if (!o) setLinkedPresentationChoice(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Prezentace k této lekci</DialogTitle>
              <DialogDescription>
                K lekci je propojená samostatná prezentace „{linkedPresentationChoice?.presentationTitle}“.
                Můžete v ní pokračovat, nebo vytvořit novou prezentaci ze obsahu lekce.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Button
                className="w-full"
                onClick={() => {
                  const id = linkedPresentationChoice!.presentationId;
                  setLinkedPresentationChoice(null);
                  navigate(`/ucitel/prezentace?open=${id}`);
                }}
              >
                Pokračovat v propojené prezentaci
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  const lesson = linkedPresentationChoice!.lesson;
                  setLinkedPresentationChoice(null);
                  await quickLaunch(lesson);
                }}
              >
                Spustit z lekce
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <PresentationEditorDialog
          presentationLesson={presentationLesson ? { ...presentationLesson, textbookId: selectedTextbook.id } : null}
          pendingSlides={pendingSlides}
          generatedSlides={generatedSlides}
          setPendingSlides={setPendingSlides}
          editingSlideIndex={editingSlideIndex}
          setEditingSlideIndex={setEditingSlideIndex}
          hasSavedPresentation={hasSavedPresentation}
          onClose={() => { setPresentationLesson(null); setPendingSlides([]); }}
          onLaunch={async (slides) => {
            const lesson = presentationLesson!;
            setPresentationLesson(null);
            setPendingSlides([]);
            await launchLiveSession(lesson, slides);
          }}
          onSave={async (slides) => {
            if (!presentationLesson) return;
            const table = presentationLesson.source === "teacher_textbook_lessons"
              ? "teacher_textbook_lessons"
              : "textbook_lessons";
            if (presentationLesson.source === "teacher_textbook_lessons") {
              await supabase
                .from(table)
                .update({ presentation_slides: slides, theme_id: themeIdFromSlides(slides) } as any)
                .eq("id", presentationLesson.id);
            }
            await savePresentationRow(presentationLesson, slides);
          }}
          existingSession={existingSession}
          onContinueExisting={() => {
            const id = existingSession!.id;
            setExistingSession(null);
            setPendingLaunchData(null);
            showProjector(id);
            navigate(`/live/ucitel/${id}`);
          }}

          onLaunchNew={launchNew}
          onCloseExisting={() => { setExistingSession(null); setPendingLaunchData(null); }}
        />
      </div>
    );
  }

  // === LIST VIEW ===
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl" style={{ paddingTop: "calc(70px + 3rem)" }}>
        <div className="flex items-center justify-between mb-8 gap-3">
          <div>
            <h1 className="font-heading text-3xl font-bold">Moje učebnice</h1>
            <p className="text-muted-foreground mt-1">Učebnice se automaticky vytvářejí při přidání předmětu, nebo je můžete vytvořit ručně.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" onClick={() => setCreateFromTemplateOpen(true)} className="gap-1">
              <Sparkles className="w-4 h-4" /> Vytvořit ze šablony
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="gap-1">
              <Plus className="w-4 h-4" /> Nová učebnice
            </Button>
          </div>
        </div>

        <TextbookList
          textbooks={textbooks}
          trashedTextbooks={trashedTextbooks}
          loading={loading}
          subjects={subjects?.map(s => s) || []}
          onOpen={openDetail}
          onCreate={() => setCreateOpen(true)}
          onChanged={fetchTextbooks}
          onShare={(tb) => setShareTarget({ id: tb.id, title: tb.title })}
        />

        <ShareContentDialog
          open={!!shareTarget}
          onOpenChange={(o) => !o && setShareTarget(null)}
          kind="textbook"
          targetId={shareTarget?.id ?? ""}
          targetTitle={shareTarget?.title}
          onChanged={fetchTextbooks}
        />

        <CreateTextbookDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={fetchTextbooks}
        />

        <CreateFromTemplateDialog
          open={createFromTemplateOpen}
          onOpenChange={setCreateFromTemplateOpen}
          onCreated={fetchTextbooks}
        />
      </main>
      <SiteFooter />

      {/* Jediné rozhodnutí při rychlém spuštění: běží starší relace. */}
      <Dialog
        open={!!existingSession && !presentationLesson}
        onOpenChange={(o) => { if (!o) { setExistingSession(null); setPendingLaunchData(null); } }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tato prezentace už běží</DialogTitle>
            <DialogDescription>
              Pro lekci „{existingSession?.title}“ je spuštěná starší relace. Chcete v ní pokračovat, nebo začít novou?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setExistingSession(null); setPendingLaunchData(null); }}>
              Zrušit
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const id = existingSession!.id;
                setExistingSession(null);
                setPendingLaunchData(null);
                showProjector(id);
                navigate(`/live/ucitel/${id}`);
              }}
            >
              Pokračovat ve staré
            </Button>
            <Button onClick={launchNew}>Začít novou</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PresentationEditorDialog

        presentationLesson={presentationLesson ? { ...presentationLesson, textbookId: selectedTextbook?.id } : null}
        pendingSlides={pendingSlides}
        generatedSlides={generatedSlides}
        setPendingSlides={setPendingSlides}
        editingSlideIndex={editingSlideIndex}
        setEditingSlideIndex={setEditingSlideIndex}
        hasSavedPresentation={hasSavedPresentation}
        onClose={() => { setPresentationLesson(null); setPendingSlides([]); }}
        onLaunch={async (slides) => {
          const lesson = presentationLesson!;
          setPresentationLesson(null);
          setPendingSlides([]);
          await launchLiveSession(lesson, slides);
        }}
        onSave={async (slides) => {
          if (!presentationLesson) return;
          const table = presentationLesson.source === "teacher_textbook_lessons"
            ? "teacher_textbook_lessons"
            : "textbook_lessons";
          if (presentationLesson.source === "teacher_textbook_lessons") {
            await supabase
              .from(table)
              .update({ presentation_slides: slides, theme_id: themeIdFromSlides(slides) } as any)
              .eq("id", presentationLesson.id);
          }
          await savePresentationRow(presentationLesson, slides);
        }}
        existingSession={existingSession}
        onContinueExisting={() => {
          const id = existingSession!.id;
          setExistingSession(null);
          setPendingLaunchData(null);
          showProjector(id);
          navigate(`/live/ucitel/${id}`);
        }}

        onLaunchNew={launchNew}
        onCloseExisting={() => { setExistingSession(null); setPendingLaunchData(null); }}
      />
    </div>
  );
};

export default TeacherTextbooks;
