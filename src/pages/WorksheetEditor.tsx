import { isDemoAccount } from "@/lib/demo-seed-textbooks";
import {
  canPublishToMaterialsOnly,
  materialsOnlyPublishPatch,
  PUBLISH_MATERIALS_ONLY_HINT,
  PUBLISH_MATERIALS_ONLY_LABEL,
  PUBLISH_MATERIALS_ONLY_TOAST,
  PUBLISH_MATERIALS_ONLY_BLOCKED,
  materialsOnlyDecision,
  materialsOnlyReasonLabel,
} from "@/lib/worksheet-publish-menu";
import { splitLessonActivities, defaultActivityMode, type LessonActivityMode } from "@/lib/worksheet-activity-modes";
import { InlineText } from "@/components/worksheet/InlineText";
import { applyWorksheetInlineTextEdit, type WorksheetInlineTextPath } from "@/lib/worksheet-inline-edit";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ownTextbooksOr } from "@/lib/demo-seed-textbooks";
import { useAuth } from "@/contexts/AuthContext";
import AiContentBadge from "@/components/ai/AiContentBadge";
import SiteHeader from "@/components/SiteHeader";
import { FolderOpen } from "lucide-react";
import {
  WORKSHEET_KINDS, WORKSHEET_KIND_LABELS, normalizeWorksheetKind, SECTION_PRESETS, SECTION_QUESTION_TYPES,
  SECTION_TYPE_LABELS, sanitizeSections, sectionTotals, clampSectionCount,
  type WorksheetKind, type WorksheetSection, type SectionPresetId, type AiFocus, type SectionQuestionType,
} from "@/lib/worksheet-kinds";
import { MediaPickerDialog } from "@/components/media/MediaPickerDialog";
import WorksheetImageField from "@/components/worksheet/WorksheetImageField";
import { fillLessonVisualImages } from "@/lib/worksheet-images";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Trash2,
  Plus,
  Eye,
  Loader2,
  CheckCircle2,
  Send,
  X,
  RotateCcw,
  Sparkles,
  BookOpen,
  Wand2,
  FileDown,
  LayoutTemplate,
  Printer,
  Link2,
  XCircle,
  Menu,
  MoreHorizontal,
  PanelRight,
  CalendarClock,
  Clock,
  ChevronsUpDown,
  Check,
  AlertTriangle,
  Library,
  BookmarkPlus,
  FileText,
} from "lucide-react";
import { usePdfExport } from "@/hooks/usePdfExport";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import SubjectPicker from "@/components/subjects/SubjectPicker";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type {
  WorksheetSpec,
  WorksheetItem,
  ItemType,
  Difficulty,
  AnswerKeyEntry,
  OfflineMode,
  GroupSize,
} from "@/lib/worksheet-spec";
import {
  emptyWorksheetSpec,
  createDefaultItem,
  createDefaultAnswerKey,
  recomputeMetadata,
  nextItemId,
  ITEM_TYPE_LABELS,
  OFFLINE_MODE_LABELS,
  GROUP_SIZE_LABELS,
} from "@/lib/worksheet-defaults";
import { OFFLINE_MODE_META } from "@/lib/worksheet-offline-meta";
import {
  splitLessonContent,
  extractTextFromBlocks,
  extractActivitiesFromBlocks,
  extractTablesFromBlocks,
  extractVisualBlocksFromBlocks,
  splitLessonIntoSections,
  type LessonBlock,
  type LessonActivity,
  type LessonTable,
  type LessonSection,
} from "@/lib/lesson-content-splitter";
import LessonSectionsPanel, {
  type BuiltWorksheetItem,
} from "@/components/worksheet/LessonSectionsPanel";
import CreateFromLessonDialog from "@/components/activities/CreateFromLessonDialog";
import LessonOrOwnSourcePicker from "@/components/sources/LessonOrOwnSourcePicker";
import { useSourceBundle } from "@/lib/use-source-bundle";
import { combineLessonAndOwn, usesLesson, type LessonOrOwnMode } from "@/lib/lesson-or-own-source";

import TableFieldsEditor from "@/components/worksheet/TableFieldsEditor";
import MindMapFieldsEditor from "@/components/worksheet/MindMapFieldsEditor";
import MethodStepsFieldsEditor from "@/components/worksheet/MethodStepsFieldsEditor";
import PracticeExamplesFieldsEditor from "@/components/worksheet/PracticeExamplesFieldsEditor";
import MethodStepsPickerDialog, { type MethodStepsPick } from "@/components/worksheet/MethodStepsPickerDialog";
import {
  buildItemsFromLessonActivity,
  mapLessonActivityToItemType,
  type MappedWorksheetItem,
} from "@/lib/lesson-activity-to-worksheet";
import { resolveLinkedLesson } from "@/lib/linked-lesson";
import { useSubjects } from "@/hooks/useSubjects";
import { useQuery } from "@tanstack/react-query";
import {
  LessonContentPickerSheet,
  AiSuggestFromLessonDialog,
} from "@/components/worksheet/LessonContentTools";
import type { AiGeneratedItem } from "@/components/worksheet/LessonContentTools";
import LessonPreviewDialog from "@/components/admin/LessonPreviewDialog";
import ActivityBlockEditor from "@/components/worksheet/ActivityBlockEditor";
import LessonVisualBlockItem from "@/components/worksheet-items/LessonVisualBlockItem";
import { ITEM_RENDERERS } from "@/components/worksheet-items";
import EditorErrorBoundary from "@/components/EditorErrorBoundary";
import { worksheetEditorPagesFromPrint } from "@/lib/worksheet-editor-pagination";
import { withWorksheetPrintPagination, type WorksheetPrintPaginationResult } from "@/lib/worksheet-print-pagination";
import { createWriteLinePatch, getWriteLineCount, getWriteLineHeightMm, answerSpaceHeightMm, WRITE_LINE_HEIGHT_MM, WRITE_LINE_HEIGHT_MIN_MM, WRITE_LINE_HEIGHT_MAX_MM, getBlankBoxHeightMm, BLANK_BOX_MIN_MM, BLANK_BOX_MAX_MM } from "@/lib/worksheet-write-lines";
import "@/styles/worksheet-editor.css";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type LessonOption = {
  id: string;
  title: string;
  type: "global" | "teacher";
  textbookId: string | null;
};
import {
  WORKSHEET_TEMPLATES,
  buildTemplate,
  type WorksheetTemplateId,
} from "@/lib/worksheet-templates";
import { downloadWorksheetPdf, buildWorksheetPdfBlobUrl } from "@/lib/worksheet-pdf-export";
import WorksheetPlayer from "@/components/WorksheetPlayer";
import { renderWorksheetVariantHtml } from "@/lib/worksheet-print-renderer";
import PublishWorksheetDialog from "@/components/worksheet/PublishWorksheetDialog";
import LinkedLessonsDialog, { type LessonChoice } from "@/components/admin/LinkedLessonsDialog";
import QuestionBankPickerDialog, { type QuestionBankItem } from "@/components/worksheet/QuestionBankPickerDialog";

/** Stejný strop, jaký bere generate-full-worksheet; nad ním se nic neořezává, jen varuje. */
const WORKSHEET_AI_SOURCE_LIMIT = 30000;

interface LinkedLessonRow {
  id: string; // worksheet_lessons.id
  lesson_id: string;
  lesson_type: "global" | "teacher";
  title: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

const ITEM_TYPES: ItemType[] = [
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "short_answer",
  "open_answer",
  "mind_map",
];

const LAYOUT_BLOCK_TYPES: ItemType[] = [
  "section_header",
  "write_lines",
  "blank_box",
  "spacer",
  "page_break",
  "instruction_box",
  "two_boxes",
  "qr_link",
  "flow_steps",
  "table",
  "image",
  "image_text",
  "gallery",
  "callout",
];

const LESSON_VISUAL_TYPES: ItemType[] = ["image", "image_text", "gallery", "callout"];

/** Metodické bloky: Postup podle metody (otevře dialog výběru) a Příklady z praxe. */
const METHOD_PRACTICE_TYPES: ItemType[] = ["method_steps", "practice_examples"];

const ACTIVITY_BLOCK_TYPES: ItemType[] = [
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "short_answer",
  "open_answer",
  "lesson_reference",
  "crossword",
  "word_search",
  "sorting",
  "flashcards",
  "image_label",
  "image_hotspot",
];

const OFFLINE_MODES: OfflineMode[] = [
  "discussion",
  "group_work",
  "practical",
  "observation",
  "reflection",
];

const MODE_OPTIONS = WORKSHEET_KINDS.map((value) => ({ value, label: WORKSHEET_KIND_LABELS[value] }));

const HISTORY_LIMIT = 50;

function pointsLabel(n: number): string {
  if (n === 1) return "bod";
  if (n >= 2 && n <= 4) return "body";
  return "bodů";
}

interface AiSuggestion {
  type: ItemType;
  difficulty: Difficulty;
  points: number;
  prompt: string;
  rationale: string;
  choices?: string[];
  correctChoice?: string;
  correctBoolean?: boolean;
  blankText?: string;
  blankAnswers?: string[];
  matchPairs?: Array<{ left: string; right: string }>;
  orderItems?: string[];
  shortAnswer?: string;
  rubric?: string;
  offlineMode?: OfflineMode;
  groupSize?: GroupSize;
  durationMin?: number;
}

// ─── SchedulePicker ──────────────────────────────────────────────
function pad(n: number) {
  return String(n).padStart(2, "0");
}

function SchedulePicker({
  initial,
  onCancel,
  onConfirm,
}: {
  initial: Date;
  onCancel: () => void;
  onConfirm: (d: Date) => void;
}) {
  const [date, setDate] = useState<Date | undefined>(initial);
  const [time, setTime] = useState<string>(`${pad(initial.getHours())}:${pad(initial.getMinutes())}`);

  function buildDate(): Date | null {
    if (!date) return null;
    const [hh, mm] = time.split(":").map((x) => Number(x));
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
    const d = new Date(date);
    d.setHours(hh, mm, 0, 0);
    return d;
  }

  const target = buildDate();
  const inFuture = target && target.getTime() > Date.now();

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs mb-2 block">Datum</Label>
        <Calendar
          mode="single"
          selected={date}
          onSelect={setDate}
          disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
          initialFocus
          className="p-3 pointer-events-auto rounded-md border"
        />
      </div>
      <div>
        <Label className="text-xs mb-2 block flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" /> Čas
        </Label>
        <Input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </div>
      {target && !inFuture && (
        <p className="text-xs text-destructive">Vyber budoucí čas.</p>
      )}
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Zrušit
        </Button>
        <Button
          size="sm"
          onClick={() => target && inFuture && onConfirm(target)}
          disabled={!target || !inFuture}
        >
          <CalendarClock className="w-4 h-4 mr-1" /> Naplánovat
        </Button>
      </div>
    </div>
  );
}

export default function WorksheetEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { data: subjectsList } = useSubjects(true);

  // Vlastní předměty učitele z teacher_textbooks.subject (DISTINCT)
  const { data: teacherSubjects } = useQuery<string[]>({
    queryKey: ["teacher-textbook-subjects", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("teacher_textbooks")
        .select("subject")
        .or(await ownTextbooksOr(user!.id))
        .is("deleted_at", null);
      if (error) throw error;
      const set = new Set<string>();
      for (const row of (data ?? []) as { subject: string | null }[]) {
        const s = (row.subject ?? "").trim();
        if (s) set.add(s);
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b, "cs"));
    },
    staleTime: 5 * 60 * 1000,
  });

  const serverPdf = usePdfExport();
  const [spec, setSpec] = useState<WorksheetSpec | null>(null);
  const [aiMeta, setAiMeta] = useState<{ aiGenerated: boolean; aiModifiedAt: string | null }>({
    aiGenerated: false,
    aiModifiedAt: null,
  });
  const [status, setStatus] = useState<"draft" | "published" | "scheduled">("draft");
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [fromLessonOpen, setFromLessonOpen] = useState(false);
  const [methodStepsPickerOpen, setMethodStepsPickerOpen] = useState(false);
  const [methodStepsInsertAt, setMethodStepsInsertAt] = useState<number | null>(null);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);
  const [returnBannerDismissed, setReturnBannerDismissed] = useState(false);
  const [printLayout, setPrintLayout] = useState<WorksheetPrintPaginationResult | null>(null);
  const printMeasureRef = useRef<HTMLIFrameElement | null>(null);
  const printMeasureGeneration = useRef(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfIncludeAnswerKey, setPdfIncludeAnswerKey] = useState(false);
  const [pdfVersion, setPdfVersion] = useState<"student" | "teacher">("student");
  const [pdfKeyPlacement, setPdfKeyPlacement] = useState<"inline" | "end" | "both">("inline");
  /** Poznámky pro učitele — ukládají se do worksheets.teacher_notes, nikdy do spec (žák spec čte). */
  const [teacherNotes, setTeacherNotes] = useState("");
  const [pdfIncludeNameField, setPdfIncludeNameField] = useState(true);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewLoading, setPdfPreviewLoading] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [showPrintTipDialog, setShowPrintTipDialog] = useState(false);
  const [dontShowPrintTipAgain, setDontShowPrintTipAgain] = useState(false);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [subjectComboOpen, setSubjectComboOpen] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState("");

  const [sourceLessonId, setSourceLessonId] = useState<string | null>(null);
  const [showInLesson, setShowInLesson] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [allLessons, setAllLessons] = useState<LessonOption[]>([]);
  const [activeLessonContent, setActiveLessonContent] = useState<string>("");
  const [activeLessonActivities, setActiveLessonActivities] = useState<LessonActivity[]>([]);
  const [activeLessonTables, setActiveLessonTables] = useState<LessonTable[]>([]);
  const [activeLessonVisuals, setActiveLessonVisuals] = useState<ReturnType<typeof extractVisualBlocksFromBlocks>>([]);
  /** Sekce lekce v chronologickém pořadí (stavba listu sekce po sekci). */
  const [activeLessonSections, setActiveLessonSections] = useState<LessonSection[]>([]);
  const [sectionsPanelOpen, setSectionsPanelOpen] = useState(false);
  /** Absolutní URL přiřazené lekce (pro QR odkazy na aktivity). */
  const [lessonLinkBase, setLessonLinkBase] = useState<string | null>(null);
  const [linkedLessons, setLinkedLessons] = useState<LinkedLessonRow[]>([]);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const fromLessonId = searchParams.get("from_lesson");
  const fromLessonType = (searchParams.get("from_lesson_type") as "global" | "teacher" | null) || null;
  const returnTo = searchParams.get("return_to");
  /** Předvyplněné téma ŠVP (generování pracovního listu k tématu). */
  const topicParam = searchParams.get("topic");
  const topicRocnikParam = searchParams.get("topic_rocnik");
  const topicSubjectParam = searchParams.get("topic_subject");
  /** Slabé místo z statistiky obtížnosti – doplňková instrukce pro AI. */
  const topicFocusParam = searchParams.get("focus");
  /** ?generate=1 — rovnou otevře dialog generování z obsahu lekce. */
  const autoGenerateParam = searchParams.get("generate");
  const autoLinkAttempted = useRef(false);

  const [suggestionDialog, setSuggestionDialog] = useState<{
    open: boolean;
    blockText: string;
    blockTitle: string;
    loading: boolean;
    suggestions: AiSuggestion[];
    customInstruction: string;
  }>({
    open: false,
    blockText: "",
    blockTitle: "",
    loading: false,
    suggestions: [],
    customInstruction: "",
  });

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialLoad = useRef(true);
  const historyRef = useRef<WorksheetSpec[]>([]);
  const skipNextHistoryPush = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // ── Načtení worksheetu ──
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!id) return;

    (async () => {
      const { data, error } = await supabase
        .from("worksheets" as any)
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) {
        toast({ title: "Nepodařilo se načíst", description: error?.message, variant: "destructive" });
        navigate("/ucitel/pracovni-listy");
        return;
      }
      const row = data as any;
      setAiMeta({ aiGenerated: !!row.ai_generated, aiModifiedAt: row.ai_modified_at ?? null });
      setSubjectId(row.subject_id ?? null);
      setTeacherNotes(row.teacher_notes ?? "");
      let loaded: WorksheetSpec = row.spec && row.spec.version ? row.spec : emptyWorksheetSpec({
        title: row.title,
        subject: row.subject,
        gradeBand: row.grade_band,
        worksheetMode: row.worksheet_mode,
      });
      loaded = {
        ...loaded,
        header: {
          ...loaded.header,
          title: row.title,
          subject: row.subject,
          gradeBand: row.grade_band,
          worksheetMode: row.worksheet_mode,
        },
      };
      setSpec(loaded);
      setStatus(row.status);
      setScheduledAt(row.scheduled_publish_at ? new Date(row.scheduled_publish_at) : null);
      setSourceLessonId(row.source_lesson_id ?? null);
      setShowInLesson(row.show_in_lesson === true);
      setActiveLessonId(row.source_lesson_id ?? null);
      setLoading(false);
      initialLoad.current = false;
    })();
  }, [authLoading, user, id, navigate]);

  // ── Načtení seznamu lekcí (globální + učitelské) pro Combobox ──
  useEffect(() => {
    if (!user) return;
    (async () => {
      // Demo účet nesmí vidět globální katalog lekcí (vč. konceptů autorky).
      const isDemo = await isDemoAccount(user.id);
      const [globalRes, teacherRes] = await Promise.all([
        isDemo
          ? Promise.resolve({ data: [] as any[] })
          : supabase
              .from("textbook_lessons")
              .select("id, title, topic_id")
              .order("title", { ascending: true })
              .limit(500),
        supabase
          .from("teacher_textbook_lessons")
          .select("id, title, textbook_id")
          .order("title", { ascending: true })
          .limit(200),
      ]);
      const merged: LessonOption[] = [
        ...(((globalRes.data ?? []) as any[]).map((l) => ({
          id: l.id,
          title: l.title,
          type: "global" as const,
          textbookId: l.topic_id ?? null,
        }))),
        ...(((teacherRes.data ?? []) as any[]).map((l) => ({
          id: l.id,
          title: l.title,
          type: "teacher" as const,
          textbookId: l.textbook_id ?? null,
        }))),
      ];
      setAllLessons(merged);
    })();
  }, [user]);

  // ── Načtení obsahu vybrané lekce (z odpovídající tabulky) ──
  useEffect(() => {
    if (!activeLessonId) {
      setActiveLessonContent("");
      setActiveLessonActivities([]);
      setActiveLessonTables([]);
      setActiveLessonVisuals([]);
      return;
    }
    const opt = allLessons.find((l) => l.id === activeLessonId);
    if (!opt) {
      // může se stát před prvním načtením seznamu — zkusíme oba zdroje
      return;
    }
    (async () => {
      const tableName =
        opt.type === "global" ? "textbook_lessons" : "teacher_textbook_lessons";
      const { data } = await supabase
        .from(tableName as any)
        .select("blocks, title")
        .eq("id", activeLessonId)
        .maybeSingle();
      const row = (data as any) ?? {};
      // obě tabulky používají jsonb `blocks`
      setActiveLessonContent(extractTextFromBlocks(row.blocks));
      setActiveLessonActivities(extractActivitiesFromBlocks(row.blocks));
      setActiveLessonTables(extractTablesFromBlocks(row.blocks));
      setActiveLessonVisuals(extractVisualBlocksFromBlocks(row.blocks));
      setActiveLessonSections(splitLessonIntoSections(row.blocks));
    })();
  }, [activeLessonId, allLessons]);

  // ── Load linked lessons ──
  const loadLinkedLessons = useCallback(async () => {
    if (!id) return;
    const { data: links } = await supabase
      .from("worksheet_lessons" as any)
      .select("id, lesson_id, lesson_type")
      .eq("worksheet_id", id);
    const rows = ((links as any[]) ?? []) as Array<{
      id: string;
      lesson_id: string;
      lesson_type: "global" | "teacher";
    }>;
    if (rows.length === 0) {
      setLinkedLessons([]);
      return;
    }
    const globalIds = rows.filter((r) => r.lesson_type === "global").map((r) => r.lesson_id);
    const teacherIds = rows.filter((r) => r.lesson_type === "teacher").map((r) => r.lesson_id);
    const [gRes, tRes] = await Promise.all([
      globalIds.length
        ? supabase.from("textbook_lessons").select("id, title").in("id", globalIds)
        : Promise.resolve({ data: [] as any[] }),
      teacherIds.length
        ? supabase.from("teacher_textbook_lessons").select("id, title").in("id", teacherIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const titleMap = new Map<string, string>();
    ((gRes.data ?? []) as any[]).forEach((l) => titleMap.set(`global-${l.id}`, l.title));
    ((tRes.data ?? []) as any[]).forEach((l) => titleMap.set(`teacher-${l.id}`, l.title));
    setLinkedLessons(
      rows.map((r) => ({
        id: r.id,
        lesson_id: r.lesson_id,
        lesson_type: r.lesson_type,
        title: titleMap.get(`${r.lesson_type}-${r.lesson_id}`) ?? "(neznámá lekce)",
      }))
    );
  }, [id]);

  useEffect(() => {
    if (!id || !user) return;
    void loadLinkedLessons();
  }, [id, user, loadLinkedLessons]);

  // ── Auto-link lesson from URL (?from_lesson=...&from_lesson_type=...) ──
  useEffect(() => {
    if (!id || !user || !fromLessonId || !fromLessonType) return;
    if (autoLinkAttempted.current) return;
    autoLinkAttempted.current = true;
    (async () => {
      await supabase.from("worksheet_lessons" as any).insert({
        worksheet_id: id,
        lesson_id: fromLessonId,
        lesson_type: fromLessonType,
        added_by: user.id,
      } as any);
      // also set as source if not yet set
      if (!sourceLessonId) {
        await supabase
          .from("worksheets" as any)
          .update({ source_lesson_id: fromLessonId, source_lesson_type: fromLessonType } as any)
          .eq("id", id);
        setSourceLessonId(fromLessonId);
        setActiveLessonId(fromLessonId);
      }
      void loadLinkedLessons();
    })();
  }, [id, user, fromLessonId, fromLessonType, sourceLessonId, loadLinkedLessons]);

  // ── Auto-save (s pending payload, který přežije unmount) ──
  const pendingSaveRef = useRef<Record<string, any> | null>(null);

  useEffect(() => {
    if (loading || !spec || !id) return;
    if (initialLoad.current) return;

    const payload = {
      title: spec.header.title,
      subject: spec.header.subject,
      subject_id: subjectId,
      grade_band: spec.header.gradeBand,
      worksheet_mode: spec.header.worksheetMode,
      spec: spec as any,
      teacher_notes: teacherNotes.trim() ? teacherNotes : null,
      ...(aiMeta.aiGenerated ? { ai_generated: true } : {}),
    } as Record<string, any>;
    pendingSaveRef.current = payload;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");

    saveTimer.current = setTimeout(async () => {
      const toSave = pendingSaveRef.current;
      if (!toSave) return;
      pendingSaveRef.current = null;
      const { error } = await supabase
        .from("worksheets" as any)
        .update(toSave as any)
        .eq("id", id);
      if (error) {
        setSaveState("error");
        pendingSaveRef.current = toSave; // ulož zpět pro retry
        toast({ title: "Ukládání selhalo", description: error.message, variant: "destructive" });
      } else {
        setSaveState("saved");
      }
    }, 1000);

    // Pozor: NEMAZAT timer při cleanup — chceme, aby pending save dokončil.
  }, [spec, id, loading, teacherNotes, aiMeta.aiGenerated]);

  // Flush při unmount (fire-and-forget)
  useEffect(() => {
    return () => {
      if (pendingSaveRef.current && id) {
        const toSave = pendingSaveRef.current;
        pendingSaveRef.current = null;
        // Fire-and-forget — prohlížeč request dokončí
        void supabase.from("worksheets" as any).update(toSave as any).eq("id", id);
      }
    };
  }, [id]);

  // Varování před zavřením okna s neuloženými změnami
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (pendingSaveRef.current) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Flush save + navigace zpět
  const handleBack = useCallback(async () => {
    setPreviewOpen(false);
    setPdfDialogOpen(false);
    setShowPrintTipDialog(false);
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
    }
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (pendingSaveRef.current && id) {
      const toSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      setSaveState("saving");
      const { error } = await supabase
        .from("worksheets" as any)
        .update(toSave as any)
        .eq("id", id);
      if (error) {
        setSaveState("error");
        pendingSaveRef.current = toSave;
        toast({ title: "Nepodařilo se uložit", description: error.message, variant: "destructive" });
        return;
      }
      setSaveState("saved");
    }
    const safeReturnTo = returnTo?.startsWith("/") && !returnTo.startsWith("//")
      ? returnTo
      : "/ucitel/pracovni-listy";
    navigate(safeReturnTo);
  }, [id, navigate, pdfPreviewUrl, returnTo]);

  // ── Spec mutator (s history push) ──
  const updateSpec = useCallback((mutator: (s: WorksheetSpec) => WorksheetSpec) => {
    setSpec((prev) => {
      if (!prev) return prev;
      initialLoad.current = false;
      if (!skipNextHistoryPush.current) {
        // push current state to history before mutating
        historyRef.current.push(prev);
        if (historyRef.current.length > HISTORY_LIMIT) {
          historyRef.current.shift();
        }
      }
      skipNextHistoryPush.current = false;
      return recomputeMetadata(mutator(prev));
    });
  }, []);

  const undo = useCallback(() => {
    const previous = historyRef.current.pop();
    if (!previous) {
      toast({ title: "Není co vrátit zpět" });
      return;
    }
    skipNextHistoryPush.current = true;
    setSpec(previous);
    toast({ title: "Vráceno zpět" });
  }, []);

  // ── Ctrl+Z handler ──
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && e.key.toLowerCase() === "z") {
        // Don't hijack inside text inputs unless empty selection — keep simple: always intercept
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
          // Let native undo happen inside text fields
          return;
        }
        e.preventDefault();
        undo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  const items = spec?.variants[0]?.items ?? [];
  const answerKeys = spec?.answerKeys[spec.variants[0]?.variantId ?? "A"] ?? [];
  const selectedItem = items.find((it) => it.id === selectedId) ?? null;
  const selectedAnswer = answerKeys.find((a) => a.itemId === selectedId) ?? null;
  // Skrytý iframe je stejný tiskový dokument jako Náhled PDF. Editor už
  // neměří vlastní komponenty ani nepoužívá odhadované kapacity stránek.
  useEffect(() => {
    if (!spec || !id) {
      setPrintLayout(null);
      return;
    }
    const generation = ++printMeasureGeneration.current;
    let cancelled = false;
    let url: string | null = null;
    setPrintLayout(null);
    void buildWorksheetPdfBlobUrl(spec, {
      worksheetId: id,
      includeAnswerKey: false,
      teacherVersion: false,
      includeNameField: pdfIncludeNameField,
    }).then((nextUrl) => {
      url = nextUrl;
      if (cancelled || generation !== printMeasureGeneration.current) {
        URL.revokeObjectURL(nextUrl);
        return;
      }
      const frame = printMeasureRef.current;
      if (!frame) return;
      frame.dataset.measureGeneration = String(generation);
      frame.src = nextUrl;
    }).catch(() => {
      if (!cancelled && generation === printMeasureGeneration.current) setPrintLayout(null);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [spec, id, pdfIncludeNameField]);

  async function handlePrintMeasureLoad() {
    const frame = printMeasureRef.current;
    if (!frame || !frame.src.startsWith("blob:")) return;
    const generation = Number(frame.dataset.measureGeneration);
    const started = Date.now();
    while (Date.now() - started < 8000) {
      if (generation !== printMeasureGeneration.current) return;
      const body = frame.contentDocument?.body;
      const state = body?.dataset.wsRenderState;
      if (state === "ready") {
        const raw = body?.dataset.wsPageLayout;
        if (!raw) return;
        try {
          const measured = JSON.parse(raw) as WorksheetPrintPaginationResult;
          if (generation === printMeasureGeneration.current) setPrintLayout(measured);
        } catch {
          // Při chybě měření zůstane jediná strana místo chybného odhadu.
        }
        return;
      }
      if (state === "error") return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  const editorPages = useMemo(
    () => worksheetEditorPagesFromPrint(items, printLayout),
    [items, printLayout],
  );

  function insertItem(type: ItemType, insertAt = items.length) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const newItem = createDefaultItem(type, insertAt + 1);
    const newKey = createDefaultAnswerKey(newItem);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0
          ? {
              ...v,
              items: [
                ...v.items.slice(0, insertAt),
                newItem,
                ...v.items.slice(insertAt),
              ].map((item, itemIndex) => ({ ...item, itemNumber: itemIndex + 1 })),
            }
          : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: [...(s.answerKeys[variantId] ?? []), newKey],
      },
    }));
    setSelectedId(newItem.id);
  }

  function addItem(type: ItemType) {
    if (type === "method_steps") {
      setMethodStepsInsertAt(items.length);
      setMethodStepsPickerOpen(true);
      return;
    }
    insertItem(type);
  }

  /** Vloží blok „Postup podle metody“ s předvyplněnými fázemi z dialogu. */
  function insertMethodSteps(pick: MethodStepsPick, insertAt = items.length) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const base = createDefaultItem("method_steps", insertAt + 1);
    const newItem: WorksheetItem = {
      ...base,
      methodId: pick.methodId,
      methodName: pick.methodName,
      methodPhases: pick.phases,
      points: pick.phases.reduce((s, p) => s + p.points, 0),
    };
    const newKey = createDefaultAnswerKey(newItem);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0
          ? {
              ...v,
              items: [
                ...v.items.slice(0, insertAt),
                newItem,
                ...v.items.slice(insertAt),
              ].map((item, itemIndex) => ({ ...item, itemNumber: itemIndex + 1 })),
            }
          : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: [...(s.answerKeys[variantId] ?? []), newKey],
      },
    }));
    setSelectedId(newItem.id);
  }

  function insertOfflineActivity(mode: OfflineMode, insertAt = items.length) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const meta = OFFLINE_MODE_META[mode];
    const base = createDefaultItem("offline_activity", insertAt + 1);
    const newItem: WorksheetItem = {
      ...base,
      offlineMode: mode,
      groupSize: meta.defaultGroup,
      durationMin: meta.defaultDuration,
      timeEstimateSec: meta.defaultDuration * 60,
      prompt: meta.defaultPrompt,
    };
    const newKey = createDefaultAnswerKey(newItem);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0
          ? {
              ...v,
              items: [
                ...v.items.slice(0, insertAt),
                newItem,
                ...v.items.slice(insertAt),
              ].map((item, itemIndex) => ({ ...item, itemNumber: itemIndex + 1 })),
            }
          : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: [...(s.answerKeys[variantId] ?? []), newKey],
      },
    }));
    setSelectedId(newItem.id);
  }

  const [bankPickerOpen, setBankPickerOpen] = useState(false);

  function insertFromBank(bankItems: QuestionBankItem[]) {
    if (!spec || bankItems.length === 0) return;
    const variantId = spec.variants[0].variantId;
    updateSpec((s) => {
      const existingItems = s.variants[0].items;
      const existingKeys = s.answerKeys[variantId] ?? [];
      const newItems: WorksheetItem[] = [];
      const newKeys: AnswerKeyEntry[] = [];
      bankItems.forEach((b, i) => {
        const type: ItemType = b.question_type;
        const base = createDefaultItem(type, existingItems.length + i + 1);
        const patch: Partial<WorksheetItem> = { prompt: b.question_text };
        let correct: string | string[] | undefined;
        if (type === "mcq") {
          const ch = b.choices ?? [];
          patch.choices = ch;
          if (typeof b.correct_index === "number" && ch[b.correct_index] !== undefined) {
            correct = ch[b.correct_index];
          } else {
            correct = ch[0] ?? "";
          }
        } else if (type === "true_false") {
          correct = b.is_true ? "Pravda" : "Nepravda";
        } else if (type === "short_answer") {
          correct = b.correct_answer ?? "";
        }
        const item: WorksheetItem = { ...base, ...patch };
        const keyBase = createDefaultAnswerKey(item);
        const key = correct !== undefined ? { ...keyBase, correctAnswer: correct } : keyBase;
        newItems.push(item);
        newKeys.push(key);
      });
      return {
        ...s,
        variants: s.variants.map((v, idx) =>
          idx === 0 ? { ...v, items: [...existingItems, ...newItems] } : v,
        ),
        answerKeys: {
          ...s.answerKeys,
          [variantId]: [...existingKeys, ...newKeys],
        },
      };
    });
    toast({
      title: "Vloženo z banky otázek",
      description: `Přidáno ${bankItems.length} ${bankItems.length === 1 ? "otázka" : bankItems.length < 5 ? "otázky" : "otázek"}.`,
    });
  }

  async function saveSelectedItemToBank() {
    if (!spec || !selectedItem || !user) return;
    const type = selectedItem.type;
    if (type !== "mcq" && type !== "true_false" && type !== "short_answer") {
      toast({
        title: "Nelze uložit do banky",
        description: "Do banky se ukládají jen typy: Výběr z možností, Pravda/Nepravda, Krátká odpověď.",
        variant: "destructive",
      });
      return;
    }
    const key = spec.answerKeys[spec.variants[0].variantId]?.find((a) => a.itemId === selectedItem.id);
    const payload: Record<string, unknown> = {
      teacher_id: user.id,
      subject: spec.header.subject ?? null,
      subject_id: subjectId,
      curriculum_topic_id: null,
      question_type: type,
      question_text: selectedItem.prompt,
      choices: null,
      correct_index: null,
      correct_answer: null,
      is_true: null,
    };
    if (type === "mcq") {
      const ch = selectedItem.choices ?? [];
      payload.choices = ch;
      const correct = String(key?.correctAnswer ?? "");
      const idx = ch.findIndex((c) => c === correct);
      payload.correct_index = idx >= 0 ? idx : 0;
    } else if (type === "true_false") {
      payload.is_true = String(key?.correctAnswer).toLowerCase() === "pravda";
    } else if (type === "short_answer") {
      payload.correct_answer = Array.isArray(key?.correctAnswer)
        ? key?.correctAnswer.join(", ")
        : (key?.correctAnswer as string) ?? "";
    }
    const { error } = await supabase.from("question_bank_items").insert(payload as never);
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Uloženo do banky otázek" });
  }



  function addOfflineActivity(mode: OfflineMode) {
    insertOfflineActivity(mode);
  }

  /** Insert worksheet item(s) prefilled from a lesson activity block. */
  function addItemFromLessonActivity(activity: LessonActivity) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const mapped = buildItemsFromLessonActivity(activity);
    if (mapped.length === 0) return;

    const newItems: WorksheetItem[] = [];
    const newKeys: ReturnType<typeof createDefaultAnswerKey>[] = [];
    mapped.forEach((m, i) => {
      const base = createDefaultItem(m.type, items.length + newItems.length + 1);
      const newItem: WorksheetItem = { ...base, ...m.patch };
      const key = createDefaultAnswerKey(newItem);
      newItems.push(newItem);
      newKeys.push(m.correct !== undefined ? { ...key, correctAnswer: m.correct } : key);
      void i;
    });

    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0 ? { ...v, items: [...v.items, ...newItems] } : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: [...(s.answerKeys[variantId] ?? []), ...newKeys],
      },
    }));
    setSelectedId(newItems[0].id);
    toast({
      title:
        newItems.length > 1
          ? `Aktivita z lekce vložena (${newItems.length} otázek)`
          : "Aktivita z lekce vložena",
      description: activity.title,
    });
  }

  function addTemplate(templateId: WorksheetTemplateId) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const startNumber = items.length + 1;
    const { items: newItems, keys: newKeys } = buildTemplate(templateId, startNumber);
    const tpl = WORKSHEET_TEMPLATES.find((t) => t.id === templateId);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0 ? { ...v, items: [...v.items, ...newItems] } : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: [...(s.answerKeys[variantId] ?? []), ...newKeys],
      },
    }));
    toast({
      title: `Šablona „${tpl?.label}" přidána`,
      description: `${newItems.length} bloků vloženo na konec.`,
    });
  }

  async function performExportPdf() {
    if (!spec || !id) return;
    setPdfExporting(true);
    try {
      await downloadWorksheetPdf(spec, {
        worksheetId: id,
        includeAnswerKey: pdfVersion === "teacher" ? true : pdfIncludeAnswerKey,
        teacherVersion: pdfVersion === "teacher",
        teacherNotes: pdfVersion === "teacher" ? teacherNotes : undefined,
        answerKeyPlacement: pdfVersion === "teacher" ? pdfKeyPlacement : undefined,
        includeNameField: pdfIncludeNameField,
      });
      setPdfDialogOpen(false);
    } catch (e: any) {
      toast({
        title: "Export PDF selhal",
        description: e?.message ?? String(e),
        variant: "destructive",
      });
    } finally {
      setPdfExporting(false);
    }
  }

  function handleExportPdf() {
    if (!spec || !id) return;
    setPdfDialogOpen(false);
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
    }
    const skip = typeof window !== "undefined" && localStorage.getItem("Bezli-skip-print-tip") === "true";
    // Otevření dalšího dialogu ve stejném okamžiku, kdy se zavírá náhled,
    // nechávalo na stránce "zamčené" klikání (pointer-events: none) → appka
    // působila zamrzle. Počkáme, až se náhled zavře.
    window.setTimeout(() => {
      if (skip) {
        void performExportPdf();
      } else {
        setShowPrintTipDialog(true);
      }
    }, 250);
  }

  function handleConfirmPrintTip() {
    if (dontShowPrintTipAgain) {
      localStorage.setItem("Bezli-skip-print-tip", "true");
    }
    setShowPrintTipDialog(false);
    void performExportPdf();
  }

  async function handlePreviewPdf() {
    if (!spec || !id) return;
    setPdfPreviewLoading(true);
    try {
      const url = await buildWorksheetPdfBlobUrl(spec, {
        worksheetId: id,
        includeAnswerKey: pdfVersion === "teacher" ? true : pdfIncludeAnswerKey,
        teacherVersion: pdfVersion === "teacher",
        teacherNotes: pdfVersion === "teacher" ? teacherNotes : undefined,
        answerKeyPlacement: pdfVersion === "teacher" ? pdfKeyPlacement : undefined,
        includeNameField: pdfIncludeNameField,
      });
      setPdfDialogOpen(false);
      setPdfPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } catch (e: any) {
      toast({
        title: "Náhled PDF selhal",
        description: e?.message ?? String(e),
        variant: "destructive",
      });
    } finally {
      setPdfPreviewLoading(false);
    }
  }

  function deleteItem(itemId: string) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0 ? { ...v, items: v.items.filter((it) => it.id !== itemId) } : v
      ),
      answerKeys: {
        ...s.answerKeys,
        [variantId]: (s.answerKeys[variantId] ?? []).filter((a) => a.itemId !== itemId),
      },
    }));
    if (selectedId === itemId) setSelectedId(null);
  }

  function updateItem(itemId: string, patch: Partial<WorksheetItem>) {
    if (!spec) return;
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0
          ? {
              ...v,
              items: v.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
            }
          : v
      ),
    }));
  }

  function updateAnswerKey(itemId: string, patch: Partial<AnswerKeyEntry>) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    updateSpec((s) => ({
      ...s,
      answerKeys: {
        ...s.answerKeys,
        [variantId]: (s.answerKeys[variantId] ?? []).map((a) =>
          a.itemId === itemId ? { ...a, ...patch } : a
        ),
      },
    }));
  }

  /** Replace whole item (used by AI refine). */
  function replaceItem(itemId: string, newItem: WorksheetItem) {
    if (!spec) return;
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) =>
        idx === 0
          ? { ...v, items: v.items.map((it) => (it.id === itemId ? newItem : it)) }
          : v
      ),
    }));
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id || !spec) return;
    const oldIdx = items.findIndex((it) => it.id === active.id);
    const newIdx = items.findIndex((it) => it.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const reordered = arrayMove(items, oldIdx, newIdx);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, idx) => (idx === 0 ? { ...v, items: reordered } : v)),
    }));
  }

  function moveItem(itemId: string, direction: -1 | 1) {
    if (!spec) return;
    const idx = items.findIndex((it) => it.id === itemId);
    if (idx < 0) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= items.length) return;
    const reordered = arrayMove(items, idx, newIdx);
    updateSpec((s) => ({
      ...s,
      variants: s.variants.map((v, i) => (i === 0 ? { ...v, items: reordered } : v)),
    }));
  }

  async function togglePublish() {
    if (!id) return;
    const next = status === "published" ? "draft" : "published";
    const { error } = await supabase
      .from("worksheets" as any)
      .update({ status: next, scheduled_publish_at: null } as any)
      .eq("id", id);
    if (error) {
      toast({ title: "Změna stavu selhala", description: error.message, variant: "destructive" });
    } else {
      setStatus(next);
      setScheduledAt(null);
      toast({ title: next === "published" ? "Publikováno" : "Vráceno do konceptu" });
    }
  }

  const [inVisiblePlan, setInVisiblePlan] = useState<boolean | null>(null);
  // Čtecí kontrola: je list (nebo jeho lekce) ve viditelném plánu hodiny? Zrcadlí is_worksheet_in_student_lesson_plan.
  const checkVisiblePlan = useCallback(async () => {
    if (!id) return;
    setInVisiblePlan(null);
    try {
      const nowIso = new Date().toISOString();
      const base = () => supabase.from("lesson_plans" as any).select("id", { count: "exact", head: true })
        .eq("visible_to_students", true)
        .or(`visible_from.is.null,visible_from.lte.${nowIso}`);
      const direct = await base().contains("worksheet_ids", [id]);
      if (direct.error) throw direct.error;
      let n = direct.count ?? 0;
      if (n === 0 && sourceLessonId) {
        const viaLesson = await base().eq("lesson_ref_id", sourceLessonId);
        if (viaLesson.error) throw viaLesson.error;
        n = viaLesson.count ?? 0;
      }
      setInVisiblePlan(n > 0);
    } catch {
      setInVisiblePlan(null);
    }
  }, [id, sourceLessonId]);
  useEffect(() => { void checkVisiblePlan(); }, [checkVisiblePlan]);
  const materialsOnly = materialsOnlyDecision({ status, show_in_lesson: showInLesson, source_lesson_id: sourceLessonId, inVisiblePlan });

  async function publishToMaterialsOnly() {
    if (!id || !materialsOnly.allowed) return;
    const { error } = await supabase
      .from("worksheets" as any)
      .update(materialsOnlyPublishPatch() as any)
      .eq("id", id);
    if (error) {
      toast({ title: "Změna stavu selhala", description: error.message, variant: "destructive" });
      return;
    }
    setStatus("published");
    setScheduledAt(null);
    toast({ title: PUBLISH_MATERIALS_ONLY_TOAST });
  }

  async function schedulePublish(when: Date) {
    if (!id) return;
    if (when.getTime() <= Date.now()) {
      toast({ title: "Vyber budoucí čas", variant: "destructive" });
      return;
    }
    const { error } = await supabase
      .from("worksheets" as any)
      .update({ status: "scheduled", scheduled_publish_at: when.toISOString() } as any)
      .eq("id", id);
    if (error) {
      toast({ title: "Naplánování selhalo", description: error.message, variant: "destructive" });
      return;
    }
    setStatus("scheduled");
    setScheduledAt(when);
    setScheduleDialogOpen(false);
    toast({ title: "Naplánováno", description: when.toLocaleString("cs-CZ") });
  }

  async function cancelSchedule() {
    if (!id) return;
    const { error } = await supabase
      .from("worksheets" as any)
      .update({ status: "draft", scheduled_publish_at: null } as any)
      .eq("id", id);
    if (error) {
      toast({ title: "Zrušení selhalo", description: error.message, variant: "destructive" });
      return;
    }
    setStatus("draft");
    setScheduledAt(null);
    toast({ title: "Plánované publikování zrušeno" });
  }

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  // Pojistka: když jsou všechny tiskové dialogy zavřené, uvolni případně
  // zaseknuté zamčení klikání/scrollu, které po sobě dialog nechal.
  useEffect(() => {
    if (pdfPreviewUrl || pdfDialogOpen || showPrintTipDialog) return;
    const t = window.setTimeout(() => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (document.body.style.pointerEvents === "none") document.body.style.pointerEvents = "";
    }, 400);
    return () => window.clearTimeout(t);
  }, [pdfPreviewUrl, pdfDialogOpen, showPrintTipDialog]);

  // ── Per-block lesson pickers ──
  const [pickerForItem, setPickerForItem] = useState<string | null>(null);
  const [aiPickerForItem, setAiPickerForItem] = useState<string | null>(null);

  // ── AI: generate whole worksheet from lesson ──
  const [showAiGenerateDialog, setShowAiGenerateDialog] = useState(false);
  /** Zaměření AI (study / technique / worksheet) – NENÍ druh listu. */
  const [aiMode, setAiMode] = useState<AiFocus>("general");
  /** Druh listu, který se po generování uloží do header.worksheetMode. */
  const [aiKind, setAiKind] = useState<WorksheetKind>("classwork");
  const [aiPreset, setAiPreset] = useState<SectionPresetId>("classwork");
  const [aiSections, setAiSections] = useState<WorksheetSection[]>(() => SECTION_PRESETS.classwork.sections.map((x) => ({ ...x })));
  const [aiDifficulty, setAiDifficulty] = useState<string>("mixed");
  const [aiCustomHint, setAiCustomHint] = useState<string>("");
  const [aiReplaceMode, setAiReplaceMode] = useState<string>("replace");
  const [aiGenerating, setAiGenerating] = useState(false);
  // Zdroj pro AI list: lekce / vlastní materiál / obojí. Vlastní materiál se nikam neukládá.
  const [aiSourceMode, setAiSourceMode] = useState<LessonOrOwnMode>("lesson");
  const aiOwnBundle = useSourceBundle("teacher", (m) => toast({ title: "Zdroj nelze přidat", description: m, variant: "destructive" }));
  /** Poměr poznámky / aktivity (jen v režimu „Výukový list – zápis a aktivity“). */
  const [aiNotesRatio, setAiNotesRatio] = useState<string>("balanced");
  /** Režim pro každou aktivitu z lekce: QR kód na aktivitu, nebo převod na blok listu. */
  const [activityModes, setActivityModes] = useState<Record<string, LessonActivityMode>>({});
  // Při otevření dialogu převezmi aktuální druh listu.
  useEffect(() => {
    if (showAiGenerateDialog && spec) setAiKind(normalizeWorksheetKind(spec.header.worksheetMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAiGenerateDialog]);
  const topicPrefillDone = useRef(false);
  /** Kontext předaný z „Návrh lekce podle metody“ (modelová situace + aktivity fází). */
  const [suggestionContext, setSuggestionContext] = useState("");
  const autoGenerateDone = useRef(false);

  // Výchozí režim aktivit = QR kód
  useEffect(() => {
    setActivityModes((prev) => {
      const next: Record<string, LessonActivityMode> = {};
      for (const a of activeLessonActivities) next[a.id] = prev[a.id] ?? defaultActivityMode(a);
      return next;
    });
  }, [activeLessonActivities]);

  // Odkaz na přiřazenou lekci — potřebný pro QR kódy na aktivity.
  useEffect(() => {
    if (!activeLessonId) {
      setLessonLinkBase(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const type = allLessons.find((l) => l.id === activeLessonId)?.type ?? "global";
      const linked = await resolveLinkedLesson(
        activeLessonId,
        type === "teacher" ? "teacher_textbook_lessons" : "textbook_lessons",
      );
      if (!cancelled) {
        setLessonLinkBase(linked ? `${window.location.origin}${linked.url}` : null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeLessonId, allLessons]);

  /** URL na konkrétní aktivitu v lekci (deep-link ?aktivita=N). */
  function activityUrlFor(deepLinkIndex: number): string | null {
    if (!lessonLinkBase) return null;
    const sep = lessonLinkBase.includes("?") ? "&" : "?";
    return `${lessonLinkBase}${sep}aktivita=${deepLinkIndex}`;
  }

  // Když učitel přišel přes „Vygenerovat pracovní list z této lekce“, otevřeme
  // panel sekcí (sekce po sekci); bez sekcí padáme na klasické AI generování.
  useEffect(() => {
    if (autoGenerateParam !== "1" || autoGenerateDone.current) return;
    if (!activeLessonContent || activeLessonContent.trim().length < 20) return;
    autoGenerateDone.current = true;
    if (activeLessonSections.length > 0) setSectionsPanelOpen(true);
    else setShowAiGenerateDialog(true);
  }, [autoGenerateParam, activeLessonContent, activeLessonSections]);

  // Otevře generování s předvyplněným tématem ŠVP.
  useEffect(() => {
    if (!topicParam || topicPrefillDone.current) return;
    topicPrefillDone.current = true;
    setAiMode("study");
    let suggestionPrefill = "";
    try {
      suggestionPrefill = (id && sessionStorage.getItem(`bezli.worksheetPrefill:${id}`)) || "";
    } catch {
      /* ignore */
    }
    if (suggestionPrefill) setSuggestionContext(suggestionPrefill);
    setAiCustomHint((prev) => {
      if (prev) return prev;
      if (suggestionPrefill) {
        return `Pracovní list k hodině „${topicParam}“ navržené podle výukové metody. Vycházej z modelové situace a aktivit z fází hodiny (viz kontext).`;
      }
      const base = `Zaměř se přesně na téma ŠVP „${topicParam}“${topicRocnikParam ? ` pro ${topicRocnikParam}. ročník` : ""}.`;
      return topicFocusParam
        ? `${base} Zaměř se především na téma, které žákům dělalo problém: „${topicFocusParam}“ – přidej k němu více procvičení a vysvětlení.`
        : base;
    });
    setShowAiGenerateDialog(true);
  }, [topicParam, topicRocnikParam, topicFocusParam, id]);

  /** Insert text from a lesson block into the targeted worksheet item. */
  function applyLessonBlockToItem(itemId: string, block: LessonBlock) {
    const it = items.find((x) => x.id === itemId);
    if (!it) return;
    const text = block.text;
    const patch: Partial<WorksheetItem> = { prompt: text };

    if (it.type === "lesson_reference") {
      const prevIds = it.lessonRefBlockIds ?? [];
      patch.prompt = block.title || it.prompt || "Obsah z lekce";
      patch.lessonRefContent = text;
      patch.lessonRefBlockIds = prevIds.includes(block.id) ? prevIds : [...prevIds, block.id];
    } else if (it.type === "fill_blank") {
      // Naive helper: blank out first long word per sentence (>= 5 chars).
      let blanked = text;
      const longWord = text.match(/\b[\p{L}]{5,}\b/u);
      if (longWord) blanked = text.replace(longWord[0], "___");
      patch.blankText = blanked;
    } else if (it.type === "section_header") {
      patch.prompt = block.title || text.slice(0, 80);
    } else if (it.type === "write_lines" || it.type === "instruction_box") {
      patch.prompt = text;
    }
    updateItem(itemId, patch);
    toast({ title: "Obsah z lekce vložen" });
  }

  /** Apply AI-generated suggestion to an existing item (preserves points/difficulty/timing). */
  /**
   * Odvodí typ úlohy z obsahu AI návrhu. Když je blok typu, který data návrhu
   * neumí uložit (např. „Řádky pro zápis“), přepne se na odpovídající typ,
   * jinak by se do listu propsal jen text zadání.
   */
  function inferTypeFromSuggestion(
    current: ItemType,
    g: AiGeneratedItem,
  ): ItemType {
    const canHold: Partial<Record<ItemType, boolean>> = {
      mcq: !!g.choices?.length,
      fill_blank: !!g.blankText,
      matching: !!g.matchPairs?.length,
      ordering: !!g.orderItems?.length,
      true_false: g.correctBoolean !== undefined,
      short_answer: !!g.shortAnswer,
    };
    if (canHold[current]) return current;
    if (g.matchPairs?.length) return "matching";
    if (g.orderItems?.length) return "ordering";
    if (g.choices?.length) return "mcq";
    if (g.blankText) return "fill_blank";
    if (g.correctBoolean !== undefined) return "true_false";
    if (g.shortAnswer) return "short_answer";
    return current;
  }

  function applyAiSuggestionToItem(itemId: string, g: AiGeneratedItem) {
    const it = items.find((x) => x.id === itemId);
    if (!it) return;
    const type = inferTypeFromSuggestion(it.type as ItemType, g);
    const patch: Partial<WorksheetItem> = { prompt: g.prompt };
    if (type !== it.type) patch.type = type;
    if (g.choices) patch.choices = g.choices;
    if (g.matchPairs) patch.matchPairs = g.matchPairs;
    if (g.orderItems) patch.orderItems = g.orderItems;
    if (g.blankText) patch.blankText = g.blankText;
    updateItem(itemId, patch);

    // Answer key update
    let correct: string | string[] | undefined;
    if (type === "mcq") correct = g.correctChoice ?? g.choices?.[0];
    else if (type === "true_false")
      correct = g.correctBoolean === undefined ? undefined : g.correctBoolean ? "true" : "false";
    else if (type === "fill_blank") correct = g.blankAnswers;
    else if (type === "matching")
      correct = (g.matchPairs ?? []).map((p) => `${p.left}=${p.right}`);
    else if (type === "ordering") correct = g.orderItems;
    else if (type === "short_answer") correct = g.shortAnswer;
    if (correct !== undefined) updateAnswerKey(itemId, { correctAnswer: correct });
    if (g.rubric) updateAnswerKey(itemId, { rubric: g.rubric });
    toast({
      title: "AI návrh aplikován",
      description:
        type !== it.type
          ? `Typ úlohy změněn na „${ITEM_TYPE_LABELS[type]?.label ?? type}“, aby se obsah vešel.`
          : undefined,
    });
  }

  /**
   * Aplikuje strukturovanou aktivitu (stejný tvar jako aktivita v lekci) na
   * vybranou položku. Případné další položky (např. víc otázek kvízu) vloží
   * hned za ni.
   */
  function applyMappedActivityToItem(itemId: string, mapped: MappedWorksheetItem[]) {
    if (!spec || mapped.length === 0) return;
    const idx = items.findIndex((x) => x.id === itemId);
    if (idx < 0) return;
    const variantId = spec.variants[0].variantId;
    const first = mapped[0];
    const extras = mapped.slice(1).map((m) => {
      const base = createDefaultItem(m.type, 0);
      const newItem: WorksheetItem = { ...base, ...m.patch };
      const key = createDefaultAnswerKey(newItem);
      return {
        item: newItem,
        key: m.correct !== undefined ? { ...key, correctAnswer: m.correct } : key,
      };
    });

    updateSpec((s) => {
      const v0 = s.variants[0];
      const patched = v0.items.map((it) =>
        it.id === itemId ? { ...it, type: first.type, ...first.patch } : it,
      );
      const withExtras = [
        ...patched.slice(0, idx + 1),
        ...extras.map((e) => e.item),
        ...patched.slice(idx + 1),
      ].map((it, i) => ({ ...it, itemNumber: i + 1 }));
      const keys = (s.answerKeys[variantId] ?? []).map((a) =>
        a.itemId === itemId && first.correct !== undefined
          ? { ...a, correctAnswer: first.correct }
          : a,
      );
      return {
        ...s,
        variants: s.variants.map((v, i) => (i === 0 ? { ...v, items: withExtras } : v)),
        answerKeys: { ...s.answerKeys, [variantId]: [...keys, ...extras.map((e) => e.key)] },
      };
    });

    toast({
      title: "Aktivita připravena",
      description:
        extras.length > 0
          ? `Vloženo ${mapped.length} úloh podle obsahu lekce.`
          : "Obsah z lekce se propsal do úlohy.",
    });
  }

  // ── AI: load suggestions for a lesson block ──
  async function openSuggestionsForBlock(block: LessonBlock) {
    setSuggestionDialog({
      open: true,
      blockText: block.text,
      blockTitle: block.title,
      loading: true,
      suggestions: [],
      customInstruction: "",
    });
    await fetchSuggestions(block.text, "");
  }

  async function fetchSuggestions(blockText: string, customInstruction: string) {
    setSuggestionDialog((d) => ({ ...d, loading: true, suggestions: [] }));
    try {
      const lesson = allLessons.find((l) => l.id === activeLessonId);
      const { data, error } = await supabase.functions.invoke("generate-block-suggestions", {
        body: {
          blockText,
          lessonTitle: lesson?.title ?? "",
          lessonSubject: spec?.header.subject ?? "",
          userInstruction: customInstruction,
        },
      });
      if (error) throw error;
      const list: AiSuggestion[] = (data as any)?.suggestions ?? [];
      if (list.length === 0) {
        setSuggestionDialog((d) => ({ ...d, loading: false }));
        toast({
          title: "Žádné návrhy",
          description: "AI nepřinesla žádné návrhy, zkus to znovu.",
          variant: "destructive",
        });
        return;
      }
      setSuggestionDialog((d) => ({ ...d, loading: false, suggestions: list }));
    } catch (err: any) {
      setSuggestionDialog((d) => ({ ...d, loading: false }));
      toast({
        title: "AI návrhy selhaly",
        description: err?.message ?? "Zkuste to znovu",
        variant: "destructive",
      });
    }
  }

  function applySuggestion(s: AiSuggestion) {
    if (!spec) return;
    const variantId = spec.variants[0].variantId;
    const base = createDefaultItem(s.type, items.length + 1);
    const newItem: WorksheetItem = {
      ...base,
      prompt: s.prompt,
      points: s.points || base.points,
      difficulty: s.difficulty,
      ...(s.choices ? { choices: s.choices } : {}),
      ...(s.matchPairs ? { matchPairs: s.matchPairs } : {}),
      ...(s.orderItems ? { orderItems: s.orderItems } : {}),
      ...(s.blankText ? { blankText: s.blankText } : {}),
      ...(s.offlineMode ? { offlineMode: s.offlineMode } : {}),
      ...(s.groupSize ? { groupSize: s.groupSize } : {}),
      ...(s.durationMin
        ? { durationMin: s.durationMin, timeEstimateSec: s.durationMin * 60 }
        : {}),
    };
    let correct: string | string[] = "";
    if (s.type === "mcq") correct = s.correctChoice ?? s.choices?.[0] ?? "";
    else if (s.type === "true_false") correct = s.correctBoolean ? "true" : "false";
    else if (s.type === "fill_blank") correct = s.blankAnswers ?? "";
    else if (s.type === "matching") correct = (s.matchPairs ?? []).map((p) => `${p.left}=${p.right}`);
    else if (s.type === "ordering") correct = s.orderItems ?? [];
    else if (s.type === "short_answer") correct = s.shortAnswer ?? "";
    const newKey: AnswerKeyEntry = {
      itemId: newItem.id,
      itemNumber: newItem.itemNumber,
      correctAnswer: correct,
      ...(s.rubric ? { rubric: s.rubric } : {}),
    };
    updateSpec((sp) => ({
      ...sp,
      variants: sp.variants.map((v, idx) =>
        idx === 0 ? { ...v, items: [...v.items, newItem] } : v
      ),
      answerKeys: {
        ...sp.answerKeys,
        [variantId]: [...(sp.answerKeys[variantId] ?? []), newKey],
      },
    }));
    setSelectedId(newItem.id);
    setSuggestionDialog((d) => ({ ...d, open: false }));
    toast({ title: "Blok přidán do listu" });
  }

  // ── Update sourceLessonId v DB když si učitel přepne ──
  async function handleSetSourceLesson(lessonId: string | null) {
    setActiveLessonId(lessonId);
    // Update DB only if changed from current source
    if (lessonId !== sourceLessonId && id) {
      await supabase
        .from("worksheets" as any)
        .update({ source_lesson_id: lessonId } as any)
        .eq("id", id);
      setSourceLessonId(lessonId);
    }
  }

  async function handleAddLinkedLessons(selected: LessonChoice[]) {
    if (!id || !user || selected.length === 0) return;
    const rows = selected.map((s) => ({
      worksheet_id: id,
      lesson_id: s.id,
      lesson_type: s.type,
      added_by: user.id,
    }));
    const { error } = await supabase.from("worksheet_lessons" as any).insert(rows as any);
    if (error) {
      toast({ title: "Nepodařilo se připojit", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `Připojeno: ${selected.length} ${selected.length === 1 ? "lekce" : "lekcí"}` });
    // UX: pokud zatím není aktivní lekce, nastav první nově přidanou
    if (!activeLessonId && selected[0]) {
      void handleSetSourceLesson(selected[0].id);
    }
    void loadLinkedLessons();
  }

  async function handleRemoveLinkedLesson(linkId: string) {
    const removed = linkedLessons.find((l) => l.id === linkId);
    const { error } = await supabase.from("worksheet_lessons" as any).delete().eq("id", linkId);
    if (error) {
      toast({ title: "Nepodařilo se odebrat", description: error.message, variant: "destructive" });
      return;
    }
    // UX: pokud byla odstraněná lekce zrovna aktivní, vyber jinou nebo vyčisti
    if (removed && removed.lesson_id === activeLessonId) {
      const remaining = linkedLessons.filter((l) => l.id !== linkId);
      void handleSetSourceLesson(remaining[0]?.lesson_id ?? null);
    }
    void loadLinkedLessons();
  }
  if (loading || !spec) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="pt-32 text-center text-muted-foreground">Načítání…</div>
      </div>
    );
  }

  const lessonBlocks = splitLessonContent(activeLessonContent);

  function openAiGenerateDialog() {
    const hasText = !!activeLessonContent && activeLessonContent.trim().length >= 20;
    setAiSourceMode(hasText || topicParam ? "lesson" : "own");
    setShowAiGenerateDialog(true);
  }

  async function handleAiGenerateAll() {
    if (!spec) return;
    const hasLessonText = usesLesson(aiSourceMode) && !!activeLessonContent && activeLessonContent.trim().length >= 20;
    if (aiSourceMode === "lesson" && !hasLessonText && !topicParam) {
      toast({
        title: "Chybí obsah lekce",
        description: "Nejdřív přiřaďte lekci s textovým obsahem.",
        variant: "destructive",
      });
      return;
    }
    setAiGenerating(true);
    try {
      // Kratší lekce posíláme vcelku (bez ořezávání), delší po úryvcích.
      // Případová studie z návrhu metody (uložená v hlavičce listu).
      const caseStudy = (spec.header as any)?.caseStudy as { scenario?: string; task?: string } | undefined;
      const lessonTextBase = hasLessonText
        ? activeLessonContent.length <= 20000
          ? activeLessonContent
          : lessonBlocks
              .map((b) => (b.title && b.title !== b.text ? `## ${b.title}\n${b.text}` : b.text))
              .filter(Boolean)
              .join("\n\n") || activeLessonContent
        : suggestionContext;
      // Kontext návrhu metody má přednost; text lekce se jen přidá.
      const lessonText =
        suggestionContext && hasLessonText
          ? `${suggestionContext}\n\n## Doplňující text lekce\n${lessonTextBase}`
          : lessonTextBase || suggestionContext;
      const combinedSource = aiSourceMode === "lesson" ? null : combineLessonAndOwn({
        mode: aiSourceMode, lessonText: hasLessonText ? lessonText : "", ownText: aiOwnBundle.state.text,
        ownState: aiOwnBundle.state, limit: WORKSHEET_AI_SOURCE_LIMIT,
      });
      if (combinedSource && !combinedSource.ok) {
        toast({ title: "Podklady nelze použít", description: combinedSource.message ?? "", variant: "destructive" });
        return;
      }

      // ── Kontext z lekce: tabulky 1:1, QR na aktivity, aktivity k převodu ──
      // Aktivity vnořené v kartách nemají vlastní odkaz → vždy se převádějí na úlohu.
      const { qr: qrActivities, convert: convertActivities } = splitLessonActivities(
        hasLessonText ? activeLessonActivities : [],
        activityModes,
      );

      let qrLinks: Array<{ label: string; url: string }> = [];
      if (qrActivities.length > 0 && activeLessonId) {
        const linked = await resolveLinkedLesson(
          activeLessonId,
          (allLessons.find((l) => l.id === activeLessonId)?.type ?? "global") === "teacher"
            ? "teacher_textbook_lessons"
            : "textbook_lessons",
        );
        if (linked) {
          const origin = window.location.origin;
          qrLinks = qrActivities.map((a) => {
            const index = a.deepLinkIndex ?? 0;
            const sep = linked.url.includes("?") ? "&" : "?";
            return { label: a.title, url: `${origin}${linked.url}${sep}aktivita=${index}` };
          });
        }
      }


      const { data, error } = await supabase.functions.invoke("generate-full-worksheet", {
        body: {
          lessonContent: combinedSource ? combinedSource.text : lessonText,
          tables: (hasLessonText ? activeLessonTables : []).map((t) => ({ rows: t.rows, caption: t.caption })),
          qrLinks,
          activityPlan: convertActivities.map((a) => ({
            title: a.title,
            activityType: a.activityType,
            detail: a.instructions,
          })),
          lessonTitle:
            (hasLessonText ? allLessons.find((l) => l.id === activeLessonId)?.title : undefined) ??
            topicParam ??
            spec.header.title,
          worksheetMode: aiKind,
          focus: aiMode,
          ...(aiKind === "project" ? {} : { sections: sanitizeSections(aiSections) }),
          difficulty: aiDifficulty,
          hint: aiCustomHint,
          ...(caseStudy && (caseStudy.scenario || caseStudy.task) ? { caseStudy } : {}),
          notesRatio: aiNotesRatio,
          ...(topicParam
            ? {
                topicTitle: topicParam,
                topicRocnik: topicRocnikParam ? Number(topicRocnikParam) : undefined,
                subject: topicSubjectParam ?? spec.header.subject ?? undefined,
              }
            : {}),
          availableTypes: [
            "mcq", "true_false", "fill_blank", "matching", "ordering",
            "short_answer", "open_answer", "section_header", "write_lines",
            "instruction_box", "two_boxes", "flow_steps",
          ],
        },
      });
      if (error) throw error;
      if (!data?.items || !Array.isArray(data.items) || data.items.length === 0) {
        throw new Error("AI nevygenerovala žádné bloky");
      }

      const baseNumber = aiReplaceMode === "replace" ? 0 : items.length;
      const rawNewItems: WorksheetItem[] = data.items.map((aiItem: any, i: number) => {
        const type = (aiItem.type ?? "short_answer") as ItemType;
        const defaults = createDefaultItem(type, baseNumber + i + 1);
        const { id: _ignoreId, ...rest } = aiItem;
        return {
          ...defaults,
          ...rest,
          id: nextItemId(),
          type,
          itemNumber: baseNumber + i + 1,
        } as WorksheetItem;
      });
      // Obrazové položky bez adresy doplníme obrázky z lekce (stejné pořadí jako v lekci).
      const newItems = hasLessonText ? fillLessonVisualImages(rawNewItems, activeLessonVisuals) : rawNewItems;

      // Aktivity označené „převést“ vložíme deterministicky – zadání 1:1 z lekce.
      const convertedItems: WorksheetItem[] = [];
      const convertedKeys: ReturnType<typeof createDefaultAnswerKey>[] = [];
      for (const a of convertActivities) {
        for (const m of buildItemsFromLessonActivity(a)) {
          const base = createDefaultItem(
            m.type,
            baseNumber + newItems.length + convertedItems.length + 1,
          );
          const converted: WorksheetItem = { ...base, ...m.patch };
          const key = createDefaultAnswerKey(converted);
          convertedItems.push(converted);
          convertedKeys.push(
            m.correct !== undefined ? { ...key, correctAnswer: m.correct } : key,
          );
        }
      }

      const newKeys = newItems.map((it, i) => {
        const aiItem: any = data.items[i] ?? {};
        const base = createDefaultAnswerKey(it);
        if (aiItem.correctAnswer !== undefined && aiItem.correctAnswer !== "") {
          return { ...base, correctAnswer: aiItem.correctAnswer };
        }
        return base;
      });

      updateSpec((s) => {
        const variantId = s.variants[0].variantId;
        // Blok „Případová studie“ z návrhu metody se při nahrazení zachová.
        const keptCase = s.variants[0].items.filter(
          (it) => it.type === "instruction_box" && /^Případová studie/.test(it.prompt ?? ""),
        );
        const keptIds = new Set(keptCase.map((it) => it.id));
        const existingItems = aiReplaceMode === "replace" ? keptCase : s.variants[0].items;
        const existingKeys =
          aiReplaceMode === "replace"
            ? (s.answerKeys[variantId] ?? []).filter((k: any) => keptIds.has(k.itemId))
            : s.answerKeys[variantId] ?? [];
        // V režimu „Technika s videi“ připravíme prázdné QR placeholdery pro videa.
        const qrCodes =
          aiMode === "technique" && (s.header.qrCodes ?? []).length === 0
            ? [
                { label: "Teorie", url: "" },
                { label: "Opakování", url: "" },
              ]
            : s.header.qrCodes;
        return {
          ...s,
          header: { ...s.header, qrCodes, worksheetMode: aiKind },
          variants: s.variants.map((v, idx) =>
            idx === 0
              ? { ...v, items: [...existingItems, ...newItems, ...convertedItems] }
              : v,
          ),
          answerKeys: {
            ...s.answerKeys,
            [variantId]: [...existingKeys, ...newKeys, ...convertedKeys],
          },
        };
      });

      toast({
        title: "Pracovní list vygenerován",
        description: `AI vytvořila ${newItems.length} bloků z obsahu lekce${
          convertedItems.length ? ` + ${convertedItems.length} úloh z aktivit` : ""
        }${activeLessonTables.length ? ` a ${activeLessonTables.length} tabulek z lekce` : ""}.`,
      });
      setShowAiGenerateDialog(false);
    } catch (err: any) {
      toast({
        title: "Chyba generování",
        description: err?.message ?? String(err),
        variant: "destructive",
      });
    } finally {
      setAiGenerating(false);
    }
  }

  /** Sestaví pracovní list z voleb u jednotlivých sekcí lekce (v jejich pořadí). */
  function handleBuildFromSections(built: BuiltWorksheetItem[], sectionNotes = "") {
    if (!spec || built.length === 0) return;
    if (sectionNotes.trim()) {
      setTeacherNotes((prev) =>
        aiReplaceMode === "replace" || !prev.trim() ? sectionNotes : `${prev.trim()}\n\n${sectionNotes}`,
      );
    }
    const baseNumber = aiReplaceMode === "replace" ? 0 : items.length;
    const newItems: WorksheetItem[] = [];
    const newKeys: ReturnType<typeof createDefaultAnswerKey>[] = [];

    built.forEach((b, i) => {
      const defaults = createDefaultItem(b.type, baseNumber + i + 1);
      const item: WorksheetItem = {
        ...defaults,
        ...b.patch,
        id: nextItemId(),
        type: b.type,
        itemNumber: baseNumber + i + 1,
      } as WorksheetItem;
      const key = createDefaultAnswerKey(item);
      newItems.push(item);
      newKeys.push(b.correct !== undefined ? { ...key, correctAnswer: b.correct } : key);
    });

    updateSpec((s) => {
      const variantId = s.variants[0].variantId;
      const existingItems = aiReplaceMode === "replace" ? [] : s.variants[0].items;
      const existingKeys = aiReplaceMode === "replace" ? [] : s.answerKeys[variantId] ?? [];
      return {
        ...s,
        variants: s.variants.map((v, idx) =>
          idx === 0 ? { ...v, items: [...existingItems, ...newItems] } : v,
        ),
        answerKeys: {
          ...s.answerKeys,
          [variantId]: [...existingKeys, ...newKeys],
        },
      };
    });

    setSectionsPanelOpen(false);
    toast({
      title: "Pracovní list sestaven",
      description: `Z ${activeLessonSections.length} sekcí lekce vzniklo ${newItems.length} bloků.${
        sectionNotes.trim() ? " Poznámky k sekcím jsou v „Poznámky pro učitele“." : ""
      }`,
    });
  }




  const SectionHeader = ({
    icon,
    children,
    count,
  }: {
    icon?: React.ReactNode;
    children: React.ReactNode;
    count?: number;
  }) => (
    <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide font-heading py-2 hover:text-foreground transition-colors group">
      <span className="flex items-center gap-1.5">
        {icon}
        {children}
        {typeof count === "number" && (
          <span className="text-[10px] text-muted-foreground/70">({count})</span>
        )}
      </span>
      <ChevronDown className="w-3.5 h-3.5 transition-transform group-data-[state=closed]:-rotate-90" />
    </CollapsibleTrigger>
  );

  const paletteContent = (
    <>
      <div className="pb-2 mb-2 border-b border-border space-y-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={() => { setBankPickerOpen(true); setMobilePaletteOpen(false); }}
        >
          <Library className="w-4 h-4" />
          Vybrat z banky otázek
        </Button>
        {selectedItem && ["mcq", "true_false", "short_answer"].includes(selectedItem.type) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-xs"
            onClick={saveSelectedItemToBank}
          >
            <BookmarkPlus className="w-4 h-4" />
            Uložit vybranou otázku do banky
          </Button>
        )}
      </div>

      <Collapsible defaultOpen>
        <SectionHeader count={LAYOUT_BLOCK_TYPES.length}>Layoutové bloky</SectionHeader>
        <CollapsibleContent className="space-y-1.5 pt-1">
          {LAYOUT_BLOCK_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => { addItem(type); setMobilePaletteOpen(false); }}
              className="w-full text-left px-3 py-1.5 rounded-md hover:bg-muted transition-colors border border-transparent hover:border-border text-sm"
              title={ITEM_TYPE_LABELS[type].description}
            >
              {ITEM_TYPE_LABELS[type].label}
            </button>
          ))}
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="mt-2 pt-2 border-t border-border" defaultOpen>
        <SectionHeader count={ACTIVITY_BLOCK_TYPES.length}>Aktivity</SectionHeader>
        <CollapsibleContent className="space-y-1.5 pt-1">
          {ACTIVITY_BLOCK_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => { addItem(type); setMobilePaletteOpen(false); }}
              className="w-full text-left px-3 py-1.5 rounded-md hover:bg-muted transition-colors border border-transparent hover:border-border text-sm"
              title={ITEM_TYPE_LABELS[type].description}
            >
              {ITEM_TYPE_LABELS[type].label}
            </button>
          ))}
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="mt-2 pt-2 border-t border-border">
        <SectionHeader count={METHOD_PRACTICE_TYPES.length}>Metody a praxe</SectionHeader>
        <CollapsibleContent className="space-y-1.5 pt-1">
          {METHOD_PRACTICE_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => { addItem(type); setMobilePaletteOpen(false); }}
              className="w-full text-left px-3 py-1.5 rounded-md hover:bg-muted transition-colors border border-transparent hover:border-border text-sm min-h-[44px]"
              title={ITEM_TYPE_LABELS[type].description}
            >
              {ITEM_TYPE_LABELS[type].label}
            </button>
          ))}
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="mt-2 pt-2 border-t border-border">
        <SectionHeader count={OFFLINE_MODES.length}>Offline aktivity</SectionHeader>
        <CollapsibleContent className="space-y-1.5 pt-1">
          {OFFLINE_MODES.map((mode) => {
            const meta = OFFLINE_MODE_META[mode];
            const Icon = meta.icon;
            return (
              <button
                key={mode}
                onClick={() => { addOfflineActivity(mode); setMobilePaletteOpen(false); }}
                className="w-full text-left px-3 py-1.5 rounded-md hover:bg-accent/10 transition-colors border border-transparent hover:border-accent/40 flex items-center gap-2 text-sm"
              >
                <Icon className="w-4 h-4 text-accent shrink-0" />
                <span className="flex-1 truncate">{meta.label}</span>
                <span className="text-[10px] text-muted-foreground">{meta.defaultDuration}′</span>
              </button>
            );
          })}
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="mt-2 pt-2 border-t border-border" defaultOpen={linkedLessons.length > 0 || !!activeLessonId}>
        <SectionHeader icon={<BookOpen className="w-3.5 h-3.5" />} count={linkedLessons.length}>
          Lekce
        </SectionHeader>
        <CollapsibleContent className="pt-1 space-y-3">
          {linkedLessons.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              Tento pracovní list zatím není napojený na žádnou lekci.
            </p>
          ) : (
            <div className="space-y-1">
              {linkedLessons.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-md border border-border bg-background text-xs"
                >
                  <Badge
                    variant={l.lesson_type === "global" ? "secondary" : "outline"}
                    className="text-[10px] px-1.5 py-0 h-4 shrink-0"
                  >
                    {l.lesson_type === "global" ? "G" : "V"}
                  </Badge>
                  <span className="truncate flex-1" title={l.title}>{l.title}</span>
                  <LessonPreviewDialog
                    compact
                    title={l.title}
                    heroImageUrl={null}
                    lessonId={l.lesson_id}
                    lessonSource={l.lesson_type}
                  />
                  <button
                    onClick={() => handleRemoveLinkedLesson(l.id)}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    title="Odebrat propojení"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-full h-8 text-xs"
            onClick={() => setLinkDialogOpen(true)}
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Přidat lekci
          </Button>

          <div className="pt-2 border-t border-border/60">
            <Label className="text-[11px] text-muted-foreground mb-1 block">
              Aktivní lekce (zdroj návrhů)
            </Label>
            <Select
              value={activeLessonId ?? "__none__"}
              onValueChange={(v) => handleSetSourceLesson(v === "__none__" ? null : v)}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Vyber lekci…" />
              </SelectTrigger>
              <SelectContent className="max-h-[60vh]">
                <SelectItem value="__none__">— Žádná —</SelectItem>
                {allLessons.length === 0 && (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    Žádné lekce k dispozici
                  </div>
                )}
                {allLessons.map((l) => (
                  <SelectItem key={`${l.type}-${l.id}`} value={l.id}>
                    <span className="inline-flex items-center gap-1.5">
                      <Badge
                        variant={l.type === "global" ? "secondary" : "outline"}
                        className="text-[10px] px-1.5 py-0 h-4"
                      >
                        {l.type === "global" ? "G" : "V"}
                      </Badge>
                      <span className="truncate">{l.title}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {activeLessonId && (
              <div className="mt-2">
                <LessonPreviewDialog
                  title={allLessons.find((l) => l.id === activeLessonId)?.title ?? "Lekce"}
                  heroImageUrl={null}
                  lessonId={activeLessonId}
                  lessonSource={allLessons.find((l) => l.id === activeLessonId)?.type ?? "global"}
                />
              </div>
            )}

            {activeLessonId && lessonBlocks.length === 0 && (
              <p className="text-xs text-muted-foreground mt-2">Lekce nemá obsah.</p>
            )}

            {lessonBlocks.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {lessonBlocks.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => openSuggestionsForBlock(b)}
                    className="w-full text-left px-2.5 py-1.5 rounded-md border border-border bg-background hover:border-primary/50 hover:bg-primary/5 transition text-xs"
                    title="Klik → AI navrhne 3 úlohy"
                  >
                    <div className="flex items-start gap-1.5">
                      <Sparkles className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                      <span className="line-clamp-2">{b.title}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {activeLessonActivities.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                  Aktivity z lekce ({activeLessonActivities.length})
                </div>
                <div className="space-y-1.5">
                  {activeLessonActivities.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => { addItemFromLessonActivity(a); setMobilePaletteOpen(false); }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md border border-border bg-background hover:border-primary/50 hover:bg-primary/5 transition text-xs"
                      title={`Vložit do PL jako ${ITEM_TYPE_LABELS[mapLessonActivityToItemType(a.activityType)]?.label ?? a.activityType}`}
                    >
                      <div className="flex items-start gap-1.5">
                        <Plus className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block truncate font-medium">{a.title}</span>
                          <span className="block text-[10px] text-muted-foreground truncate">
                            {ITEM_TYPE_LABELS[mapLessonActivityToItemType(a.activityType)]?.label ?? a.activityType}
                          </span>
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="mt-2 pt-2 border-t border-border">
        <SectionHeader icon={<LayoutTemplate className="w-3.5 h-3.5" />} count={WORKSHEET_TEMPLATES.length}>
          Metody
        </SectionHeader>
        <CollapsibleContent className="space-y-1.5 pt-1">
          {WORKSHEET_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => { addTemplate(tpl.id); setMobilePaletteOpen(false); }}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-border bg-background hover:border-primary/50 hover:bg-primary/5 transition text-xs"
              title={`${tpl.description} — vloží ${tpl.blockCount} bloků`}
            >
              <div className="font-medium text-sm flex items-center gap-1.5">
                <LayoutTemplate className="w-3 h-3 text-primary" />
                {tpl.label}
              </div>
            </button>
          ))}
        </CollapsibleContent>
      </Collapsible>

      <div className="mt-4 pt-3 border-t border-border text-xs text-muted-foreground">
        <p className="mb-1">{items.length} otázek</p>
        {(spec.renderConfig?.pointsEnabled ?? true) && (
          <p className="mb-1">{spec.metadata.totalPoints} {pointsLabel(spec.metadata.totalPoints)}</p>
        )}
        <p>~{spec.metadata.totalTimeMin} min</p>
      </div>
    </>
  );

  async function toggleShowInLesson(next: boolean) {
    if (!id) return;
    const prev = showInLesson;
    setShowInLesson(next);
    const { error } = await supabase.from("worksheets" as any).update({ show_in_lesson: next } as any).eq("id", id);
    if (error) {
      setShowInLesson(prev);
      toast({ title: "Nastavení se neuložilo", description: error.message, variant: "destructive" });
    }
  }

  const worksheetSettingsContent = (
    <div className="space-y-5">
      <div>
        <h3 className="font-heading text-sm font-semibold text-foreground">Nastavení listu</h3>
        <p className="mt-1 text-xs text-muted-foreground">Údaje záhlaví a tiskové volby</p>
      </div>
      {sourceLessonId && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <Label htmlFor="ws-show-in-lesson" className="text-sm">Zobrazit žákům u lekce</Label>
            <p className="mt-1 text-xs text-muted-foreground">Publikovaný list uvidí žáci s přístupem k lekci přímo v učebnici.</p>
          </div>
          <Switch id="ws-show-in-lesson" checked={showInLesson} onCheckedChange={toggleShowInLesson} />
        </div>
      )}
      <div className="space-y-4 border-b border-border pb-5">
        <div>
          <Label className="text-xs">Předmět</Label>
          <div className="mt-1">
            <SubjectPicker
              value={subjectId}
              textValue={spec.header.subject || ""}
              onChange={({ subjectId: nextSubjectId, name }) => {
                setSubjectId(nextSubjectId);
                updateSpec((state) => ({ ...state, header: { ...state.header, subject: name } }));
              }}
              placeholder="Vyber nebo založ předmět…"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Ročník</Label>
          <Select
            value={spec.header.gradeBand || "__none__"}
            onValueChange={(value) => updateSpec((state) => ({
              ...state,
              header: { ...state.header, gradeBand: value === "__none__" ? "" : value },
            }))}
          >
            <SelectTrigger className="mt-1"><SelectValue placeholder="Vyber ročník…" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— Nezadáno —</SelectItem>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => (
                <SelectItem key={number} value={`${number}. ročník`}>{number}. ročník</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Druh listu</Label>
          <Select
            value={normalizeWorksheetKind(spec.header.worksheetMode)}
            onValueChange={(value) => updateSpec((state) => ({ ...state, header: { ...state.header, worksheetMode: value } }))}
          >
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MODE_OPTIONS.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Pokyny pro žáka</Label>
          <Textarea
            className="mt-1"
            value={spec.header.instructions ?? ""}
            onChange={(event) => updateSpec((state) => ({
              ...state,
              header: { ...state.header, instructions: event.target.value },
            }))}
            rows={3}
            placeholder="Pokyny pro žáka…"
          />
        </div>
        <div>
          <Label className="text-xs">Hustota tisku</Label>
          <Select
            value={spec.header.printDensity ?? "compact"}
            onValueChange={(value) => updateSpec((state) => ({
              ...state,
              header: { ...state.header, printDensity: value as "compact" | "normal" | "loose" },
            }))}
          >
            <SelectTrigger className="mt-1" aria-label="Hustota tisku"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="compact">Kompaktní (méně mezer)</SelectItem>
              <SelectItem value="normal">Běžná</SelectItem>
              <SelectItem value="loose">Volná (více místa)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Collapsible>
          <CollapsibleTrigger className="flex w-full items-center justify-between py-1 text-sm font-medium">
            Poznámky pro učitele
            <ChevronDown className="h-4 w-4" />
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            <Textarea
              value={teacherNotes}
              onChange={(event) => setTeacherNotes(event.target.value)}
              rows={5}
              placeholder="Kdy list použít, doporučený čas, tipy k vyhodnocení…"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">Žáci je neuvidí; patří jen do verze pro učitele.</p>
          </CollapsibleContent>
        </Collapsible>
        <Collapsible>
          <CollapsibleTrigger className="flex w-full items-center justify-between py-1 text-sm font-medium">
            QR kódy v záhlaví
            <ChevronDown className="h-4 w-4" />
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-2 pt-2">
            {(spec.header.qrCodes ?? []).map((qrCode, index) => (
              <div key={index} className="space-y-1 rounded-md border border-border p-2">
                <Input
                  value={qrCode.label}
                  placeholder="Popisek"
                  onChange={(event) => updateSpec((state) => ({
                    ...state,
                    header: { ...state.header, qrCodes: (state.header.qrCodes ?? []).map((entry, entryIndex) => entryIndex === index ? { ...entry, label: event.target.value } : entry) },
                  }))}
                />
                <div className="flex gap-1">
                  <Input
                    value={qrCode.url}
                    placeholder="https://…"
                    onChange={(event) => updateSpec((state) => ({
                      ...state,
                      header: { ...state.header, qrCodes: (state.header.qrCodes ?? []).map((entry, entryIndex) => entryIndex === index ? { ...entry, url: event.target.value } : entry) },
                    }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Smazat QR kód"
                    onClick={() => updateSpec((state) => ({
                      ...state,
                      header: { ...state.header, qrCodes: (state.header.qrCodes ?? []).filter((_, entryIndex) => entryIndex !== index) },
                    }))}
                  ><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
            {(spec.header.qrCodes ?? []).length < 5 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => updateSpec((state) => ({
                  ...state,
                  header: { ...state.header, qrCodes: [...(state.header.qrCodes ?? []), { label: "", url: "" }] },
                }))}
              ><Plus className="mr-1 h-4 w-4" /> Přidat QR kód</Button>
            )}
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );


  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      {/* Spacer for fixed SiteHeader (h ~70px) */}
      <div aria-hidden className="h-[70px] shrink-0" />

      {/* Sticky toolbar — top matches fixed SiteHeader height (70 px) */}
      <div className="sticky top-[70px] z-30 bg-background/95 backdrop-blur border-b border-border pt-px">
        <div className="container mx-auto px-3 py-3 flex flex-wrap items-center gap-x-1.5 gap-y-2 sm:flex-nowrap sm:px-4 sm:gap-3 max-w-[1600px]">
          <Button variant="ghost" size="sm" onClick={handleBack} className="shrink-0">
            <ChevronLeft className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Zpět</span>
          </Button>

          {/* Mobile: open palette drawer */}
          <Button
            variant="outline"
            size="sm"
            className="md:hidden shrink-0"
            onClick={() => setMobilePaletteOpen(true)}
            title="Otevřít paletu"
          >
            <Menu className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="2xl:hidden shrink-0"
            onClick={() => setMobilePropsOpen(true)}
            title="Otevřít nastavení"
            aria-label="Otevřít nastavení"
          >
            <PanelRight className="w-4 h-4" />
          </Button>

          <span className="min-w-0 flex-1 truncate text-sm font-semibold sm:max-w-md sm:text-base">
            {spec.header.title}
          </span>
          <AiContentBadge aiGenerated={aiMeta.aiGenerated} aiModifiedAt={aiMeta.aiModifiedAt} className="hidden sm:inline-flex" />
          <Select
            value={normalizeWorksheetKind(spec.header.worksheetMode)}
            onValueChange={(value) => updateSpec((state) => ({ ...state, header: { ...state.header, worksheetMode: value } }))}
          >
            <SelectTrigger aria-label="Druh listu" className="order-last h-10 w-full shrink-0 sm:order-none sm:h-8 sm:w-[150px] border-primary/40 bg-primary/10 font-semibold text-primary">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODE_OPTIONS.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={undo}
              title="Zpět (Ctrl+Z)"
              disabled={historyRef.current.length === 0}
              className="hidden xl:inline-flex"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <div className="hidden md:block">
              <SaveIndicator state={saveState} />
            </div>
            <div className="hidden md:flex items-center gap-2 px-2 border-l border-border ml-1">
              <Switch
                id="points-enabled"
                checked={spec.renderConfig?.pointsEnabled ?? true}
                onCheckedChange={(checked) =>
                  updateSpec((s) => ({
                    ...s,
                    renderConfig: { ...s.renderConfig, pointsEnabled: checked },
                  }))
                }
              />
              <Label htmlFor="points-enabled" className="text-xs cursor-pointer whitespace-nowrap">
                {(spec.renderConfig?.pointsEnabled ?? true) ? "Bodované" : "Nebodované"}
              </Label>
            </div>
            {(spec.renderConfig?.pointsEnabled ?? true) && (
              <Badge variant="outline" className="hidden xl:inline-flex whitespace-nowrap">
                Celkem: {spec.metadata.totalPoints} {pointsLabel(spec.metadata.totalPoints)}
              </Badge>
            )}
            <Badge
              variant={status === "published" ? "default" : status === "scheduled" ? "outline" : "secondary"}
              className="hidden lg:inline-flex"
            >
              {status === "published"
                ? "Publikováno"
                : status === "scheduled"
                  ? scheduledAt
                    ? `Naplánováno · ${scheduledAt.toLocaleDateString("cs-CZ")} ${scheduledAt.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" })}`
                    : "Naplánováno"
                  : "Koncept"}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void handlePreviewPdf()} className="hidden xl:inline-flex">
              <Eye className="w-4 h-4 mr-1" /> Náhled
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPdfDialogOpen(true)} className="hidden xl:inline-flex">
              <Printer className="w-4 h-4 mr-1" /> Tisk/PDF
            </Button>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="hidden md:inline-flex">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSectionsPanelOpen(true)}
                      disabled={activeLessonSections.length === 0}
                    >
                      <FileText className="w-4 h-4 lg:mr-1" aria-hidden /><span className="sr-only lg:not-sr-only">Sekce lekce</span>
                    </Button>
                  </span>
                </TooltipTrigger>
                {activeLessonSections.length === 0 && (
                  <TooltipContent>Nejdřív přiřaďte lekci s obsahem</TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
            <Button variant="outline" className="hidden min-h-11 whitespace-nowrap xl:inline-flex" onClick={() => setFromLessonOpen(true)}><Sparkles className="w-4 h-4 mr-1 shrink-0" />Vytvořit z lekce</Button>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="hidden xl:inline-flex">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={openAiGenerateDialog}
                    >
                      <Sparkles className="w-4 h-4 mr-1" /> AI vytvoří pracovní list
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Z lekce nebo z vlastního materiálu</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button
              variant="outline"
              size="sm"
              onClick={() => id && serverPdf.exportOne("worksheet", id)}
              disabled={!id || serverPdf.loading}
              className="hidden xl:inline-flex"
              title="Vygenerovat PDF na serveru (konzistentní výstup)"
            >
              {serverPdf.loading ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4 mr-1" />
              )}
              PDF (server)
            </Button>

            {/* Mobilní overflow menu — sdružuje akce skryté na malých obrazovkách */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="xl:hidden shrink-0"
                  aria-label="Další akce"
                  title="Další akce"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-popover">
                <DropdownMenuItem
                  onClick={undo}
                  disabled={historyRef.current.length === 0}
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Zpět
                </DropdownMenuItem>
                <DropdownMenuItem className="xl:hidden" onClick={() => setFromLessonOpen(true)}>
                  <Sparkles className="w-4 h-4 mr-2" /> Vytvořit z lekce
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handlePreviewPdf()}>
                  <Eye className="w-4 h-4 mr-2" /> Náhled
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPdfDialogOpen(true)}>
                  <Printer className="w-4 h-4 mr-2" /> Tisk / PDF
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={openAiGenerateDialog}
                >
                  <Sparkles className="w-4 h-4 mr-2" /> AI pracovní list
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => id && serverPdf.exportOne("worksheet", id)}
                  disabled={!id || serverPdf.loading}
                >
                  {serverPdf.loading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4 mr-2" />
                  )}
                  PDF (server)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Publish dropdown */}
            <DropdownMenu onOpenChange={(o) => { if (o) void checkVisiblePlan(); }}>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Send className="w-4 h-4 lg:mr-1" /><span className="sr-only lg:hidden">Zadat a publikovat</span>
                  <span className="hidden lg:inline">
                    {status === "published"
                      ? "Publikováno"
                      : status === "scheduled"
                        ? "Naplánováno"
                        : "Publikovat"}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72 bg-popover">
                <DropdownMenuItem onClick={() => setPublishDialogOpen(true)}>
                  <Send className="w-4 h-4 mr-2" /> Zadat žákům…
                </DropdownMenuItem>
                {canPublishToMaterialsOnly(status) && !materialsOnly.allowed && (
                  <DropdownMenuItem disabled className="items-start opacity-100 data-[disabled]:opacity-100">
                    <BookOpen className="w-4 h-4 mr-2 mt-0.5 shrink-0 text-muted-foreground" />
                    <span className="flex flex-col text-muted-foreground">
                      <span className="text-xs">{PUBLISH_MATERIALS_ONLY_BLOCKED}</span>
                      <span className="text-xs font-medium">{materialsOnlyReasonLabel(materialsOnly.reason)}</span>
                    </span>
                  </DropdownMenuItem>
                )}
                {materialsOnly.allowed && (
                  <DropdownMenuItem
                    onClick={() => void publishToMaterialsOnly()}
                    className="items-start"
                  >
                    <BookOpen className="w-4 h-4 mr-2 mt-0.5 shrink-0" />
                    <span className="flex flex-col">
                      <span>{PUBLISH_MATERIALS_ONLY_LABEL}</span>
                      <span className="text-xs text-muted-foreground">{PUBLISH_MATERIALS_ONLY_HINT}</span>
                    </span>
                  </DropdownMenuItem>
                )}
                {status === "published" && (
                  <DropdownMenuItem onClick={togglePublish}>
                    <RotateCcw className="w-4 h-4 mr-2" /> Vrátit do konceptu
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setScheduleDialogOpen(true)}>
                  <CalendarClock className="w-4 h-4 mr-2" />
                  {status === "scheduled" ? "Změnit termín…" : "Naplánovat publikaci…"}
                </DropdownMenuItem>
                {status === "scheduled" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={cancelSchedule} className="text-destructive">
                      <X className="w-4 h-4 mr-2" /> Zrušit plán
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

          </div>
        </div>
      </div>

      <main className={`worksheet-editor-shell flex-1 w-full px-3 pt-6 xl:px-6 ${returnTo && id && !returnBannerDismissed ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-8"}`}>
        <div className="grid items-start gap-4 md:grid-cols-[210px_minmax(0,1fr)] 2xl:grid-cols-[240px_minmax(0,1fr)_300px]">

          {/* ── PALETA ── */}
          <aside className={`hidden rounded-lg border border-border bg-card p-3 md:sticky md:top-[140px] md:block ${returnTo && id && !returnBannerDismissed ? "md:max-h-[calc(100vh-240px)]" : "md:max-h-[calc(100vh-160px)]"} md:overflow-y-auto lg:p-4`}>

            {paletteContent}
          </aside>

          {/* ── CANVAS ── */}
          <section className="worksheet-a4-stage min-w-0 rounded-lg bg-muted/50 px-3 py-5 sm:px-5">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                <div className="mx-auto flex w-full flex-col gap-5 min-[1100px]:w-max">
                  {editorPages.map((page, pageIndex) => (
                    <article key={`${pageIndex}-${page.items[0]?.id ?? "empty"}`} className="worksheet-a4-page relative">
                      <div className="worksheet-a4-content">
                        {pageIndex === 0 && (
                          <>
                            {(() => {
                              const qrs = (spec.header.qrCodes ?? []).filter((qr) => qr.url?.trim());
                              return (
                                <div className="worksheet-a4-hero">
                                  {qrs.length > 0 && (
                                    <div className="flex shrink-0 items-start gap-2" aria-label="QR kódy v záhlaví">
                                      {qrs.map((qr, qrIndex) => (
                                        <figure key={qrIndex} className="flex w-[18mm] flex-col items-center gap-0.5">
                                          <div className="rounded-sm bg-card p-0.5"><QRCodeSVG value={qr.url} size={60} /></div>
                                          {qr.label && <figcaption className="line-clamp-2 text-center text-[6.5pt] leading-tight text-muted-foreground">{qr.label}</figcaption>}
                                        </figure>
                                      ))}
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    {/* Víceřádkové pole, aby se dlouhý název na úzkém displeji zalomil místo oříznutí; Enter nový řádek nevkládá. */}
                                    <textarea
                                      aria-label="Název pracovního listu"
                                      rows={1}
                                      value={spec.header.title}
                                      ref={(node) => { if (node) { node.style.height = "auto"; node.style.height = `${node.scrollHeight}px`; } }}
                                      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                                      onChange={(event) => {
                                        const node = event.currentTarget;
                                        node.style.height = "auto";
                                        node.style.height = `${node.scrollHeight}px`;
                                        const title = event.target.value.replace(/[\r\n]+/g, " ");
                                        updateSpec((state) => ({ ...state, header: { ...state.header, title } }));
                                      }}
                                    />
                                    <div className="mt-1 text-[8.5pt] font-semibold text-muted-foreground">
                                      {[spec.header.subject, spec.header.gradeBand].filter(Boolean).join(" · ") || "Pracovní list"}
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                            <div className="mt-3 flex flex-wrap gap-x-7 gap-y-2 border-b border-border pb-3 text-[9pt]">
                              {spec.header.studentNameField && <span><strong>Jméno:</strong> ____________________</span>}
                              {spec.header.dateField && <span><strong>Datum:</strong> ____________</span>}
                              {spec.header.classField && <span><strong>Třída:</strong> ____________</span>}
                            </div>
                            {spec.header.instructions && <div className="worksheet-a4-instructions">{spec.header.instructions}</div>}
                            {!spec.header.instructions && <div className="h-[8mm]" />}
                          </>
                        )}
                        {page.items.length === 0 ? (
                          <button type="button" onClick={() => setMobilePaletteOpen(true)} className="flex min-h-[160px] w-full flex-col items-center justify-center rounded-md border border-dashed border-border text-muted-foreground md:pointer-events-none">
                            <span className="font-medium">Zatím žádné položky</span>
                            <span className="mt-1 text-sm">Přidejte první položku z palety.</span>
                          </button>
                        ) : page.items.map((item) => {
                          const itemIndex = items.findIndex((entry) => entry.id === item.id);
                          const answerKey = answerKeys.find((entry) => entry.itemId === item.id) ?? null;
                          return (
                            <div key={item.id} className="group/insert">
                              <SortableItemBlock
                                item={item}
                                answerKey={answerKey}
                                expanded={item.id === selectedId}
                                pointsEnabled={spec.renderConfig?.pointsEnabled ?? true}
                                onExpand={() => setSelectedId(item.id)}
                                onCollapse={() => setSelectedId(null)}
                                onDelete={() => deleteItem(item.id)}
                                onUpdateItem={(patch) => updateItem(item.id, patch)}
                                onUpdateKey={(patch) => updateAnswerKey(item.id, patch)}
                                onInlineTextEdit={(path, value) => updateSpec((current) => applyWorksheetInlineTextEdit(current, item.id, path, value))}
                                onApplyRefined={(refined) => replaceItem(item.id, refined)}
                                onMoveUp={() => moveItem(item.id, -1)}
                                onMoveDown={() => moveItem(item.id, 1)}
                                hasLesson={lessonBlocks.length > 0}
                                onPickFromLesson={() => setPickerForItem(item.id)}
                                onAiFromLesson={() => setAiPickerForItem(item.id)}
                              />
                              <InsertItemControl
                                onInsert={(type) => insertItem(type, itemIndex + 1)}
                                onInsertOffline={(mode) => insertOfflineActivity(mode, itemIndex + 1)}
                                onInsertMethodSteps={() => {
                                  setMethodStepsInsertAt(itemIndex + 1);
                                  setMethodStepsPickerOpen(true);
                                }}
                              />
                            </div>
                          );
                        })}
                        {page.hasOversizedItem && (
                          <div className="mt-2 flex items-center gap-2 text-xs text-destructive">
                            <AlertTriangle className="h-4 w-4" /> Tato položka přesahuje jednu tiskovou stranu.
                          </div>
                        )}
                      </div>
                      <span className="worksheet-page-number">Konec strany {pageIndex + 1} z {editorPages.length}</span>
                    </article>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </section>

          <aside className="hidden rounded-lg border border-border bg-card p-4 2xl:sticky 2xl:top-[140px] 2xl:block 2xl:max-h-[calc(100vh-160px)] 2xl:overflow-y-auto">
            {worksheetSettingsContent}
          </aside>
        </div>
      </main>

      {/* Mimo obrazovku, ale s reálným A4 layoutem: zde se měří strany editoru. */}
      <iframe
        ref={printMeasureRef}
        onLoad={() => void handlePrintMeasureLoad()}
        aria-hidden="true"
        tabIndex={-1}
        title="Měření tiskového stránkování"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: "210mm",
          height: "297mm",
          border: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      />

      {/* Mobile drawer (palette) */}
      <Sheet open={mobilePaletteOpen} onOpenChange={setMobilePaletteOpen}>
        <SheetContent side="left" className="w-[88vw] sm:max-w-sm overflow-y-auto p-4">
          <SheetHeader className="mb-3">
            <SheetTitle>Paleta</SheetTitle>
          </SheetHeader>
          {paletteContent}
        </SheetContent>
      </Sheet>

      <Sheet open={mobilePropsOpen} onOpenChange={setMobilePropsOpen}>
        <SheetContent side="right" className="w-[92vw] overflow-y-auto p-4 sm:max-w-md">
          <SheetHeader className="mb-3"><SheetTitle>Nastavení</SheetTitle></SheetHeader>
          {worksheetSettingsContent}
        </SheetContent>
      </Sheet>

      {/* Publish + assign dialog */}
      {id && (
        <PublishWorksheetDialog
          open={publishDialogOpen}
          onOpenChange={setPublishDialogOpen}
          worksheetId={id}
          worksheetTitle={spec.header.title}
          subjectId={subjectId}
          sourceLessonId={sourceLessonId}
          onPublished={(info) => {
            if (info.worksheetPublished === false) return;
            if (typeof info?.showInLesson === "boolean") setShowInLesson(info.showInLesson);
            setStatus("published");
            setScheduledAt(null);
          }}
        />
      )}

      {/* Schedule publish dialog */}
      <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">

          <DialogHeader>
            <DialogTitle>Naplánovat publikaci</DialogTitle>
            <DialogDescription>
              Pracovní list se automaticky publikuje ve zvolený čas.
            </DialogDescription>
          </DialogHeader>
          <SchedulePicker
            initial={scheduledAt ?? new Date(Date.now() + 60 * 60 * 1000)}
            onCancel={() => setScheduleDialogOpen(false)}
            onConfirm={(d) => schedulePublish(d)}
          />
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Náhled pracovního listu</DialogTitle>
          </DialogHeader>
          <iframe
            title="Tiskový náhled pracovního listu"
            className="w-full h-[75vh] rounded border border-border bg-card"
            srcDoc={previewOpen ? withWorksheetPrintPagination(renderWorksheetVariantHtml(spec, spec.variants[0].variantId)) : ""}
          />
        </DialogContent>
      </Dialog>

      {/* PDF Export dialog */}
      <Dialog open={pdfDialogOpen} onOpenChange={setPdfDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">

          <DialogHeader>
            <DialogTitle>Export PDF</DialogTitle>
            <DialogDescription>
              PDF bude obsahovat QR kód s odkazem na online verzi pro žáky.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between gap-3 p-3 border border-border rounded-lg bg-muted/30">
              <div>
                <Label className="text-sm">Pole pro jméno žáka</Label>
                <p className="text-xs text-muted-foreground">Hlavička s linkou pro jméno.</p>
              </div>
              <Switch
                checked={pdfIncludeNameField}
                onCheckedChange={setPdfIncludeNameField}
              />
            </div>
            <div className="p-3 border border-border rounded-lg bg-muted/30 space-y-2">
              <Label className="text-sm">Verze</Label>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Verze PDF">
                {([
                  ["student", "Žákovská", "Jen zadání pro žáky"],
                  ["teacher", "Verze pro učitele", "Poznámky + klíč odpovědí"],
                ] as const).map(([v, label, hint]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={pdfVersion === v}
                    onClick={() => setPdfVersion(v)}
                    className={`text-left rounded-md border p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      pdfVersion === v ? "border-primary bg-primary/10" : "border-border bg-background"
                    }`}
                  >
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-[11px] text-muted-foreground">{hint}</div>
                  </button>
                ))}
              </div>
              {pdfVersion === "teacher" && !teacherNotes.trim() && (
                <p className="text-[11px] text-muted-foreground">
                  Poznámky pro učitele jsou zatím prázdné – vytiskne se jen klíč odpovědí.
                </p>
              )}
            </div>
            {pdfVersion === "teacher" && (
            <div className="p-3 border border-border rounded-lg bg-muted/30 space-y-2">
              <Label className="text-sm" id="pdf-key-placement-label">Klíč odpovědí</Label>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="pdf-key-placement-label">
                {([
                  ["inline", "Přímo u otázek"],
                  ["end", "Na konci listu"],
                  ["both", "Obojí"],
                ] as const).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={pdfKeyPlacement === v}
                    onClick={() => setPdfKeyPlacement(v)}
                    className={`text-left rounded-md border p-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      pdfKeyPlacement === v ? "border-primary bg-primary/10" : "border-border bg-background"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            )}
            {pdfVersion === "student" && (
            <div className="flex items-center justify-between gap-3 p-3 border border-border rounded-lg bg-muted/30">
              <div>
                <Label className="text-sm">Zahrnout odpověďový klíč</Label>
                <p className="text-xs text-muted-foreground">Učitelská verze – pouze pro vlastní použití.</p>
              </div>
              <Switch
                checked={pdfIncludeAnswerKey}
                onCheckedChange={setPdfIncludeAnswerKey}
              />
            </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPdfDialogOpen(false)} disabled={pdfExporting}>
                Zrušit
              </Button>
              <Button variant="outline" onClick={handlePreviewPdf} disabled={pdfPreviewLoading || pdfExporting}>
                {pdfPreviewLoading ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Eye className="w-4 h-4 mr-1" />
                )}
                Náhled
              </Button>
              <Button onClick={handleExportPdf} disabled={pdfExporting}>
                {pdfExporting ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4 mr-1" />
                )}
                Tisk / PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF Preview dialog */}
      <Dialog
        open={!!pdfPreviewUrl}
        onOpenChange={(o) => {
          if (!o) {
            if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
            setPdfPreviewUrl(null);
            setPdfDialogOpen(false);
          }
        }}
      >
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Náhled PDF</DialogTitle>
            <DialogDescription>
              {pdfVersion === "teacher"
                ? "Verze pro učitele – na konci jsou poznámky a klíč odpovědí. Nedávejte žákům."
                : "Takhle bude vypadat pracovní list pro žáky."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-hidden">
            {pdfPreviewUrl && (
              <iframe
                src={pdfPreviewUrl}
                className="w-full h-full border rounded"
                title="Náhled pracovního listu"
              />
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleExportPdf} disabled={pdfExporting}>
              {pdfExporting ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4 mr-1" />
              )}
              Tisk / PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print tip dialog */}
      <Dialog open={showPrintTipDialog} onOpenChange={setShowPrintTipDialog}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Před tiskem PDF</DialogTitle>
            <DialogDescription>
              Pro čistý PDF výstup vypněte v print dialogu záhlaví a zápatí prohlížeče.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-semibold mb-2">Postup:</p>
              <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground">
                <li>V print dialogu klikněte „Další nastavení"</li>
                <li>Vypněte přepínač „Záhlaví a zápatí"</li>
                <li>Pokračujte „Uložit jako PDF"</li>
              </ol>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={dontShowPrintTipAgain}
                onCheckedChange={(checked) => setDontShowPrintTipAgain(!!checked)}
              />
              <span className="text-muted-foreground">Příště nezobrazovat</span>
            </label>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPrintTipDialog(false)}>
              Zrušit
            </Button>
            <Button onClick={handleConfirmPrintTip} disabled={pdfExporting}>
              {pdfExporting ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : null}
              Pokračovat na tisk
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI generate full worksheet */}
      <Dialog open={showAiGenerateDialog} onOpenChange={setShowAiGenerateDialog}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden" data-testid="ai-generate-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              AI vytvoří pracovní list
            </DialogTitle>
            <DialogDescription>
              AI analyzuje obsah lekce nebo váš vlastní materiál a navrhne kompletní pracovní list.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 min-w-0">
            <LessonOrOwnSourcePicker
              idPrefix="ws-src"
              mode={aiSourceMode}
              onModeChange={setAiSourceMode}
              bundle={aiOwnBundle}
              disabled={aiGenerating}
              combined={combineLessonAndOwn({
                mode: aiSourceMode,
                lessonText: activeLessonContent && activeLessonContent.trim().length >= 20 ? activeLessonContent : (topicParam ?? ""),
                ownText: aiOwnBundle.state.text, ownState: aiOwnBundle.state, limit: WORKSHEET_AI_SOURCE_LIMIT,
              })}
              lessonSlot={
                <p className="text-sm text-muted-foreground break-words">
                  {activeLessonContent && activeLessonContent.trim().length >= 20
                    ? <>Lekce: <span className="font-medium text-foreground">{allLessons.find((l) => l.id === activeLessonId)?.title ?? "přiřazená lekce"}</span></>
                    : topicParam ? <>Téma: <span className="font-medium text-foreground">{topicParam}</span></>
                    : "K listu není přiřazená lekce s textem. Přiřaďte ji v editoru, nebo zvolte Vlastní materiál."}
                </p>
              }
            />
            <div className="space-y-1.5">
              <Label>Druh listu</Label>
              <Select value={aiKind} onValueChange={(v) => setAiKind(v as WorksheetKind)}>
                <SelectTrigger aria-label="Druh listu pro AI"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover">
                  {WORKSHEET_KINDS.map((k) => <SelectItem key={k} value={k}>{WORKSHEET_KIND_LABELS[k]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Zaměření</Label>
              <Select value={aiMode} onValueChange={(v) => setAiMode(v as AiFocus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover">
                  <SelectItem value="general">Běžné (podle druhu listu)</SelectItem>
                  <SelectItem value="study">Výukový list – zápis a aktivity</SelectItem>
                  <SelectItem value="technique">Technika s videi</SelectItem>
                  <SelectItem value="worksheet">Pracovní list s aktivitami (zápis, pokyny, boxy)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {aiMode === "study" && (
              <div className="space-y-1.5">
                <Label>Poměr poznámky / aktivity</Label>
                <Select value={aiNotesRatio} onValueChange={setAiNotesRatio}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="notes">Hlavně poznámky</SelectItem>
                    <SelectItem value="balanced">Vyvážené</SelectItem>
                    <SelectItem value="activities">Hlavně aktivity</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  AI automaticky prokládá prostor na zápis a aktivity – nemusíte to psát do pokynu.
                </p>
              </div>
            )}
            {topicParam && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                {suggestionContext ? "Generuje se z návrhu hodiny" : "Generuje se k tématu ŠVP"} <strong>{topicParam}</strong>
                {topicRocnikParam ? ` · ${topicRocnikParam}. ročník` : ""}
                {topicSubjectParam ? ` · ${topicSubjectParam}` : ""}
                {suggestionContext && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">Zobrazit předaný kontext</summary>
                    <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{suggestionContext}</pre>
                  </details>
                )}
              </div>
            )}
            {aiKind === "project" ? (
              <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                AI vytvoří zadání projektu: cíl, kroky, výstup, kritéria hodnocení s body a místo na poznámky.
              </div>
            ) : (
              <AiSectionsBuilder
                preset={aiPreset}
                sections={aiSections}
                onPreset={(id) => {
                  setAiPreset(id);
                  if (id !== "custom") {
                    setAiSections(SECTION_PRESETS[id].sections.map((x) => ({ ...x })));
                    setAiKind(SECTION_PRESETS[id].kind);
                  }
                }}
                onChange={(next) => { setAiSections(next); setAiPreset("custom"); }}
              />
            )}
            <div className="space-y-1.5">
              <Label>Obtížnost</Label>
              <Select value={aiDifficulty} onValueChange={setAiDifficulty}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover">
                  <SelectItem value="easy">Lehká (1. ročník, základy)</SelectItem>
                  <SelectItem value="mixed">Smíšená (doporučeno)</SelectItem>
                  <SelectItem value="hard">Těžká (maturitní úroveň)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {activeLessonTables.length > 0 && (
              <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                Z lekce se převezme{" "}
                <strong>
                  {activeLessonTables.length}{" "}
                  {activeLessonTables.length === 1 ? "tabulka" : "tabulky"}
                </strong>{" "}
                – vloží se do listu přesně tak, jak jsou v lekci.
              </div>
            )}
            {activeLessonActivities.length > 0 && (
              <div className="space-y-2 min-w-0">
                <Label>Aktivity z lekce</Label>
                <p className="text-xs text-muted-foreground break-words">
                  U každé aktivity vyberte, jestli má být v listu QR kód (žák ji vyplní
                  v appce), jestli se má převést na tisknutelnou úlohu, nebo ji nezahrnout.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline"
                    onClick={() => setActivityModes(Object.fromEntries(activeLessonActivities.map((a) => [a.id, "none" as const])))}>
                    Nezahrnout žádnou
                  </Button>
                  <Button type="button" size="sm" variant="outline"
                    onClick={() => setActivityModes(Object.fromEntries(activeLessonActivities.map((a) => [a.id, defaultActivityMode(a)])))}>
                    Zahrnout všechny
                  </Button>
                  {(() => {
                    const n = activeLessonActivities.filter((a) => activityModes[a.id] === "none").length;
                    return n > 0 ? (
                      <span className="text-xs text-muted-foreground" aria-live="polite">
                        Vynechá se {n} z {activeLessonActivities.length}
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activeLessonActivities.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2"
                    >
                      <span className="text-sm truncate min-w-0 flex-1">{a.title}</span>
                      <Select
                        value={activityModes[a.id] ?? defaultActivityMode(a)}
                        onValueChange={(v) =>
                          setActivityModes((prev) => ({ ...prev, [a.id]: v as LessonActivityMode }))
                        }
                      >
                        <SelectTrigger className="w-full sm:w-[190px] shrink-0" aria-label={`Co s aktivitou ${a.title}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-popover">
                          {a.deepLinkIndex !== undefined && <SelectItem value="qr">QR kód na aktivitu</SelectItem>}
                          <SelectItem value="convert">Převést na úlohu v listu</SelectItem>
                          <SelectItem value="none">Nezahrnout</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Volitelný pokyn pro AI</Label>
              <Textarea
                className="w-full"
                value={aiCustomHint}
                onChange={(e) => setAiCustomHint(e.target.value)}
                placeholder="Např. zaměř se na definice a pojmy, přidej praktické úkoly, vynechej otevřené otázky…"
                rows={2}
              />
            </div>
            {items.length > 0 && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-50 border border-yellow-200">
                <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 shrink-0" />
                <div className="flex-1 space-y-2">
                  <p className="text-sm text-yellow-800">
                    Pracovní list už obsahuje {items.length} bloků.
                  </p>
                  <Select value={aiReplaceMode} onValueChange={setAiReplaceMode}>
                    <SelectTrigger className="w-full bg-background"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-popover">
                      <SelectItem value="replace">Nahradit vše</SelectItem>
                      <SelectItem value="append">Přidat na konec</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <Button onClick={handleAiGenerateAll} disabled={aiGenerating} className="w-full">
              {aiGenerating ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generuji pracovní list…</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Vygenerovat pracovní list</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stavba listu sekce po sekci (pracovní list z lekce) */}
      <CreateFromLessonDialog open={fromLessonOpen} onOpenChange={setFromLessonOpen} onInsert={block => {
        const built = buildItemsFromLessonActivity({ id: block.id, title: block.props.title, activityType: block.props.activityType, props: block.props });
        if (!built.length) return;
        updateSpec(s => {
          const variant = s.variants[0];
          if (!variant) return s;
          const inserted = built.map((b, i) => ({ ...createDefaultItem(b.type, variant.items.length + i + 1), ...b.patch, source: block.props.source, ai_generated: true }));
          const keys = inserted.map((item, i) => ({ ...createDefaultAnswerKey(item), ...(built[i].correct !== undefined ? { correctAnswer: built[i].correct } : {}) }));
          return { ...s, variants: s.variants.map((v, i) => i === 0 ? { ...v, items: [...v.items, ...inserted] } : v), answerKeys: { ...s.answerKeys, [variant.variantId]: [...(s.answerKeys[variant.variantId] ?? []), ...keys] } };
        });
        setAiMeta({ aiGenerated: true, aiModifiedAt: null });
      }} />
      <LessonSectionsPanel
        open={sectionsPanelOpen}
        onOpenChange={setSectionsPanelOpen}
        sections={activeLessonSections}
        lessonTitle={allLessons.find((l) => l.id === activeLessonId)?.title}
        activityUrlFor={activityUrlFor}
        onBuild={handleBuildFromSections}
      />

      <LessonContentPickerSheet
        open={pickerForItem !== null}
        onOpenChange={(v) => { if (!v) setPickerForItem(null); }}
        blocks={lessonBlocks}
        onPick={(block) => {
          if (pickerForItem) applyLessonBlockToItem(pickerForItem, block);
        }}
      />

      <AiSuggestFromLessonDialog
        open={aiPickerForItem !== null}
        onOpenChange={(v) => { if (!v) setAiPickerForItem(null); }}
        blocks={lessonBlocks}
        itemType={
          (items.find((it) => it.id === aiPickerForItem)?.type ?? "mcq") as ItemType
        }
        lessonTitle={allLessons.find((l) => l.id === activeLessonId)?.title}
        lessonSubject={spec?.header.subject}
        onApply={(g) => {
          if (aiPickerForItem) applyAiSuggestionToItem(aiPickerForItem, g);
        }}
        onApplyMapped={(m) => {
          if (aiPickerForItem) applyMappedActivityToItem(aiPickerForItem, m);
        }}
      />

      <Dialog
        open={suggestionDialog.open}
        onOpenChange={(o) => setSuggestionDialog((d) => ({ ...d, open: o }))}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              AI návrhy úloh
            </DialogTitle>
            <DialogDescription className="text-xs">
              K pasáži: <span className="italic">{suggestionDialog.blockTitle}</span>
            </DialogDescription>
          </DialogHeader>

          {suggestionDialog.loading && (
            <div className="py-12 text-center text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
              Generuji návrhy…
            </div>
          )}

          {!suggestionDialog.loading && suggestionDialog.suggestions.length > 0 && (
            <div className="space-y-3">
              {suggestionDialog.suggestions.map((s, idx) => (
                <div
                  key={idx}
                  className="border border-border rounded-lg p-3 hover:border-primary/40 transition"
                >
                  <div className="flex items-center gap-2 mb-2 text-xs">
                    <Badge variant="secondary">
                      {ITEM_TYPE_LABELS[s.type]?.label ?? s.type}
                    </Badge>
                    <Badge variant="outline">
                      {s.difficulty === "easy"
                        ? "Lehká"
                        : s.difficulty === "medium"
                        ? "Střední"
                        : "Těžká"}
                    </Badge>
                    <Badge variant="outline">{s.points} b</Badge>
                  </div>
                  <p className="text-sm font-medium mb-1">{s.prompt}</p>
                  {s.choices && (
                    <ul className="text-xs text-muted-foreground list-disc list-inside mb-1">
                      {s.choices.map((c, i) => (
                        <li
                          key={i}
                          className={c === s.correctChoice ? "font-semibold text-foreground" : ""}
                        >
                          {c}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-muted-foreground italic mb-2">
                    💡 {s.rationale}
                  </p>
                  <Button size="sm" onClick={() => applySuggestion(s)}>
                    <Plus className="w-3 h-3 mr-1" /> Přidat do listu
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Custom prompt */}
          <div className="border-t border-border pt-3 mt-2">
            <Label className="text-xs">Vlastní zadání pro AI</Label>
            <div className="flex gap-2 mt-1">
              <Input
                placeholder="např. „udělej z toho test pravda/nepravda"
                value={suggestionDialog.customInstruction}
                onChange={(e) =>
                  setSuggestionDialog((d) => ({ ...d, customInstruction: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    fetchSuggestions(
                      suggestionDialog.blockText,
                      suggestionDialog.customInstruction,
                    );
                  }
                }}
              />
              <Button
                size="sm"
                onClick={() =>
                  fetchSuggestions(
                    suggestionDialog.blockText,
                    suggestionDialog.customInstruction,
                  )
                }
                disabled={suggestionDialog.loading}
              >
                <Wand2 className="w-3 h-3 mr-1" /> Znovu
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <LinkedLessonsDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        allLessons={allLessons.map((l) => ({ id: l.id, title: l.title, type: l.type }))}
        alreadyLinkedKeys={
          new Set(linkedLessons.map((l) => `${l.lesson_type}-${l.lesson_id}`))
        }
        onConfirm={handleAddLinkedLessons}
      />

      <QuestionBankPickerDialog
        open={bankPickerOpen}
        onOpenChange={setBankPickerOpen}
        worksheetSubject={spec?.header.subject ?? null}
        onInsert={insertFromBank}
      />

      <MethodStepsPickerDialog
        open={methodStepsPickerOpen}
        onOpenChange={setMethodStepsPickerOpen}
        onInsert={(pick) => insertMethodSteps(pick, methodStepsInsertAt ?? items.length)}
      />



      {returnTo && id && !returnBannerDismissed && (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 bg-card border border-border rounded-xl shadow-lg p-2 sm:p-3 flex items-center justify-between gap-2 text-sm sm:inset-x-auto sm:left-4 sm:bottom-4 sm:justify-start">
          <span className="hidden text-muted-foreground sm:inline">Pokračovat zpět do úkolu:</span>
          <Button
            size="sm"
            onClick={() => {
              const sep = returnTo.includes("?") ? "&" : "?";
              navigate(`${returnTo}${sep}worksheetId=${id}`);
            }}
          >
            Vrátit se k úkolu
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Zavřít upozornění"
            className="h-7 w-7 p-0"
            onClick={() => setReturnBannerDismissed(true)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── SaveIndicator ───────────────────────────

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "saving")
    return (
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <Loader2 className="w-3 h-3 animate-spin" /> Ukládám…
      </span>
    );
  if (state === "saved")
    return (
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <CheckCircle2 className="w-3 h-3" /> Uloženo
      </span>
    );
  if (state === "error")
    return <span className="text-xs text-destructive">Chyba ukládání</span>;
  return null;
}

function InsertItemControl({
  onInsert,
  onInsertOffline,
  onInsertMethodSteps,
}: {
  onInsert: (type: ItemType) => void;
  onInsertOffline: (mode: OfflineMode) => void;
  onInsertMethodSteps: () => void;
}) {
  return (
    <div className="relative flex h-5 items-center justify-center" role="group" aria-label="Vložit blok za tuto položku">
      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-border opacity-0 transition-opacity group-hover/insert:opacity-100 group-focus-within/insert:opacity-100" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="relative z-10 h-7 gap-1 bg-background px-2 text-xs opacity-0 shadow-sm transition-opacity group-hover/insert:opacity-100 group-focus-within/insert:opacity-100 max-md:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Přidat sem
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="max-h-[70vh] w-64 overflow-y-auto bg-popover">
          <DropdownMenuLabel>Layoutové bloky</DropdownMenuLabel>
          {LAYOUT_BLOCK_TYPES.map((type) => (
            <DropdownMenuItem key={type} onSelect={() => onInsert(type)}>
              {ITEM_TYPE_LABELS[type].label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Aktivity</DropdownMenuLabel>
          {ACTIVITY_BLOCK_TYPES.map((type) => (
            <DropdownMenuItem key={type} onSelect={() => onInsert(type)}>
              {ITEM_TYPE_LABELS[type].label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Metody a praxe</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => onInsertMethodSteps()}>
            {ITEM_TYPE_LABELS.method_steps.label}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onInsert("practice_examples")}>
            {ITEM_TYPE_LABELS.practice_examples.label}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Offline aktivity</DropdownMenuLabel>
          {OFFLINE_MODES.map((mode) => {
            const meta = OFFLINE_MODE_META[mode];
            const Icon = meta.icon;
            return (
              <DropdownMenuItem key={mode} onSelect={() => onInsertOffline(mode)}>
                <Icon className="mr-2 h-4 w-4 text-accent" />
                {meta.label}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Typy, jejichž text v těle lze upravit přímo v listu (kroky 1 až 3). */
const INLINE_EDIT_TYPES = new Set<ItemType>(["section_header", "instruction_box", "mcq", "image_text", "callout", "flow_steps", "table"]);

function SortableItemBlock({
  item,
  answerKey,
  expanded,
  pointsEnabled,
  onExpand,
  onCollapse,
  onDelete,
  onUpdateItem,
  onUpdateKey,
  onInlineTextEdit,
  onApplyRefined,
  onMoveUp,
  onMoveDown,
  hasLesson,
  onPickFromLesson,
  onAiFromLesson,
}: {
  item: WorksheetItem;
  answerKey: AnswerKeyEntry | null;
  expanded: boolean;
  pointsEnabled: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onDelete: () => void;
  onUpdateItem: (p: Partial<WorksheetItem>) => void;
  onUpdateKey: (p: Partial<AnswerKeyEntry>) => void;
  onInlineTextEdit: (path: WorksheetInlineTextPath, value: string) => void;
  onApplyRefined: (refined: WorksheetItem) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  hasLesson: boolean;
  onPickFromLesson: () => void;
  onAiFromLesson: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const Renderer = ITEM_RENDERERS[item.type];
  const numberedTypes: ItemType[] = ["mcq", "true_false", "fill_blank", "matching", "ordering", "short_answer", "open_answer", "offline_activity", "mind_map"];
  const showQuestionHeader = numberedTypes.includes(item.type);

  const isOffline = item.type === "offline_activity";
  const offlineMeta = isOffline && item.offlineMode ? OFFLINE_MODE_META[item.offlineMode] : null;
  const OfflineIcon = offlineMeta?.icon;
  const typeLabel = ITEM_TYPE_LABELS[item.type].label;

  return (
    <Popover open={expanded} onOpenChange={(open) => open ? onExpand() : onCollapse()}>
      <PopoverAnchor asChild>
      <div
      ref={setNodeRef}
      style={style}
      className="worksheet-paper-item group"
      data-item-id={item.id}
      data-selected={expanded}
      onClick={onExpand}
    >
      <div className="worksheet-paper-toolbar rounded-md border border-border bg-card p-0.5 shadow-md" onClick={(event) => event.stopPropagation()}>
        <Button {...attributes} {...listeners} size="icon" variant="ghost" className="h-7 w-7 touch-none cursor-grab" aria-label="Přesunout"><GripVertical className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onMoveUp} title="Nahoru"><ChevronUp className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onMoveDown} title="Dolů"><ChevronDown className="h-4 w-4" /></Button>
        {expanded && <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onCollapse} title="Dokončit"><Check className="h-4 w-4" /></Button>}
        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={onDelete} title="Smazat blok"><Trash2 className="h-4 w-4" /></Button>
      </div>
      <div className="worksheet-paper-body">
        {showQuestionHeader && (
          <div className="worksheet-paper-prompt">
            <div className="min-w-0 flex-1" onClick={(event) => event.stopPropagation()}>
              <InlineText value={item.prompt ?? ""} onCommit={(v) => onInlineTextEdit("prompt", v)} ariaLabel="Zadání úlohy" placeholder="Bez zadání" />
            </div>
            {pointsEnabled && item.points > 0 && <span className="worksheet-paper-points">{item.points} b</span>}
          </div>
        )}
        <div className={showQuestionHeader ? "worksheet-paper-renderer" : ""}>
          {Renderer ? (
            <EditorErrorBoundary resetKey={JSON.stringify(item)}>
              <Renderer item={item} value={undefined} onChange={() => undefined} disabled showResults={false} answerKeyEntry={answerKey ?? undefined} onEditText={INLINE_EDIT_TYPES.has(item.type) ? onInlineTextEdit : undefined} />
            </EditorErrorBoundary>
          ) : null}
        </div>
        <EditorImageSlot item={item} expanded={expanded} onUpdateItem={onUpdateItem} />
        {item.type !== "write_lines" && item.type !== "blank_box" && item.answerSpace.type !== "none" && item.answerSpace.heightMm > 0 && (
          <div
            className={`worksheet-paper-answer worksheet-paper-answer--${item.answerSpace.type}`}
            data-testid="editor-answer-space"
            style={{
              height: `${answerSpaceHeightMm(item.answerSpace)}mm`,
              ...(item.answerSpace.type === "lines" ? { backgroundSize: `100% ${WRITE_LINE_HEIGHT_MM}mm` } : {}),
            }}
          />
        )}
        {expanded && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed border-border px-1 pt-3" onClick={(event) => event.stopPropagation()}>
            <Button size="sm" variant="outline" onClick={onPickFromLesson} disabled={!hasLesson}><BookOpen className="mr-1 h-4 w-4" /> Vybrat z lekce</Button>
            <Button size="sm" variant="outline" onClick={onAiFromLesson} disabled={!hasLesson}><Sparkles className="mr-1 h-4 w-4" /> AI návrh</Button>
          </div>
        )}
      </div>
      </div>
      </PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={10}
        collisionPadding={16}
        className="worksheet-item-context-panel w-[min(720px,calc(100vw-2rem))] max-h-[72vh] overflow-y-auto p-0"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-popover px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{typeLabel}</p>
            <p className="text-xs text-muted-foreground">Úpravy vybrané položky</p>
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={onCollapse}>
            <Check className="mr-1 h-4 w-4" /> Hotovo
          </Button>
        </div>
        <div className="p-4">
          <PropertiesPanel
            item={item}
            answerKey={answerKey}
            pointsEnabled={pointsEnabled}
            onUpdateItem={onUpdateItem}
            onUpdateKey={onUpdateKey}
          />
          <AiBlockChat item={item} onApplyRefined={onApplyRefined} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ─────────────────────────── AI Block Chat (properties panel) ───────────────────────────

function AiBlockChat({
  item,
  onApplyRefined,
}: {
  item: WorksheetItem;
  onApplyRefined: (refined: WorksheetItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [pending, setPending] = useState<{
    refinedBlock: WorksheetItem;
    changesSummary: string[];
  } | null>(null);

  async function runAction(action: string, customInstruction?: string) {
    setLoading(true);
    setPending(null);
    try {
      const { data, error } = await supabase.functions.invoke("worksheet-block-refine", {
        body: {
          block: item,
          action,
          customInstruction: customInstruction ?? "",
        },
      });
      if (error) throw error;
      setPending({
        refinedBlock: (data as any).refinedBlock as WorksheetItem,
        changesSummary: (data as any).changesSummary ?? [],
      });
    } catch (err: any) {
      toast({
        title: "AI úprava selhala",
        description: err?.message ?? "Zkuste to znovu",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  function applyPending() {
    if (!pending) return;
    onApplyRefined(pending.refinedBlock);
    setPending(null);
    setCustomPrompt("");
    toast({ title: "Úprava použita" });
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4 pt-3 border-t border-border">
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wide hover:text-foreground">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" /> Zeptej se AI
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => runAction("simplify")}
          >
            Zjednodušit
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => runAction("harder")}
          >
            Ztížit
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => runAction("rephrase")}
          >
            Přeformulovat
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => runAction("add_hint")}
          >
            Přidat hint
          </Button>
        </div>

        <div className="flex gap-1.5">
          <Input
            placeholder="Vlastní pokyn…"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            disabled={loading}
            onKeyDown={(e) => {
              if (e.key === "Enter" && customPrompt.trim()) {
                runAction("custom", customPrompt.trim());
              }
            }}
            className="text-xs"
          />
          <Button
            size="sm"
            disabled={loading || !customPrompt.trim()}
            onClick={() => runAction("custom", customPrompt.trim())}
          >
            <Wand2 className="w-3 h-3" />
          </Button>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3 h-3 animate-spin" /> AI pracuje…
          </div>
        )}

        {pending && (
          <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs space-y-2">
            <p className="font-semibold text-foreground">Navržené změny:</p>
            <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
              {pending.changesSummary.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <p className="text-foreground">
              <span className="font-medium">Nový text:</span> {pending.refinedBlock.prompt}
            </p>
            <div className="flex gap-1.5">
              <Button size="sm" onClick={applyPending}>
                Použít
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
                Zahodit
              </Button>
            </div>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

// Zástupný blok pro vložení obrázku — jen v papírovém editoru, nikdy u žáka/tisku/PDF.
export function isEmptyEditorImageItem(item: WorksheetItem): boolean {
  if (item.type === "image" || item.type === "image_text") return !item.imageUrl;
  if (item.type === "gallery") return !(item.galleryImages ?? []).some((g) => g.url);
  return false;
}

function EditorImageSlot({ item, expanded, onUpdateItem }: { item: WorksheetItem; expanded: boolean; onUpdateItem: (p: Partial<WorksheetItem>) => void }) {
  if (item.type !== "image" && item.type !== "image_text" && item.type !== "gallery") return null;
  const empty = isEmptyEditorImageItem(item);
  if (!empty && !expanded) return null;
  const gallery = item.type === "gallery";
  return (
    <div className="mt-2" data-editor-image-slot onClick={(e) => e.stopPropagation()}>
      <WorksheetImageField
        compact
        url={gallery ? undefined : item.imageUrl}
        alt={gallery ? undefined : item.imageAlt}
        emptyText={gallery && !empty ? "Přidat další obrázek" : "Klikněte a vložte obrázek"}
        onChange={(p) => {
          if (gallery) {
            if (p.url) onUpdateItem({ galleryImages: [...(item.galleryImages ?? []).filter((g) => g.url), { url: p.url, alt: p.alt }] });
            return;
          }
          onUpdateItem({
            ...(p.url !== undefined ? { imageUrl: p.url } : {}),
            ...(p.alt !== undefined ? { imageAlt: p.alt } : {}),
          });
        }}
      />
    </div>
  );
}

// ─────────────────────────── Properties panel ───────────────────────────

function PropertiesPanel({
  item,
  answerKey,
  pointsEnabled,
  onUpdateItem,
  onUpdateKey,
}: {
  item: WorksheetItem;
  answerKey: AnswerKeyEntry | null;
  pointsEnabled: boolean;
  onUpdateItem: (p: Partial<WorksheetItem>) => void;
  onUpdateKey: (p: Partial<AnswerKeyEntry>) => void;
}) {
  return (
    <div className="space-y-4 text-sm">
      {LESSON_VISUAL_TYPES.includes(item.type) && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
          <p className="text-xs font-medium text-muted-foreground">Náhled bloku převzatého z lekce</p>
          <LessonVisualBlockItem
            item={item}
            value={undefined}
            onChange={() => undefined}
            disabled
            showResults={false}
          />
        </div>
      )}
      {(item.type === "image" || item.type === "image_text") && (
        <WorksheetImageField
          url={item.imageUrl}
          alt={item.imageAlt}
          onChange={(p) => onUpdateItem({
            ...(p.url !== undefined ? { imageUrl: p.url } : {}),
            ...(p.alt !== undefined ? { imageAlt: p.alt } : {}),
          })}
        />
      )}
      {item.type === "image" && (
        <div>
          <Label className="text-xs">Popisek pod obrázkem</Label>
          <Input value={item.imageCaption ?? ""} onChange={(e) => onUpdateItem({ imageCaption: e.target.value })} />
        </div>
      )}
      {item.type === "image_text" && (
        <div>
          <Label className="text-xs">Text vedle obrázku</Label>
          <Textarea value={item.imageText ?? ""} onChange={(e) => onUpdateItem({ imageText: e.target.value })} rows={4} />
        </div>
      )}
      {item.type === "gallery" && (
        <div className="space-y-3">
          {(item.galleryImages ?? []).map((img, gi) => (
            <div key={gi} className="rounded-md border border-border p-2">
              <WorksheetImageField
                label={`Obrázek ${gi + 1}`}
                url={img.url}
                alt={img.alt}
                onChange={(p) => {
                  const list = [...(item.galleryImages ?? [])];
                  if (p.url === "" ) { list.splice(gi, 1); }
                  else list[gi] = { ...list[gi], ...(p.url !== undefined ? { url: p.url } : {}), ...(p.alt !== undefined ? { alt: p.alt } : {}) };
                  onUpdateItem({ galleryImages: list });
                }}
              />
            </div>
          ))}
          <WorksheetImageField
            label="Přidat obrázek do galerie"
            url=""
            onChange={(p) => {
              if (p.url) onUpdateItem({ galleryImages: [...(item.galleryImages ?? []), { url: p.url }] });
            }}
          />
        </div>
      )}
      <div>
        <Label className="text-xs">Otázka</Label>
        <Textarea
          value={item.prompt}
          onChange={(e) => onUpdateItem({ prompt: e.target.value })}
          rows={3}
        />
      </div>

      <div className={pointsEnabled ? "grid grid-cols-2 gap-2" : ""}>
        {pointsEnabled && (
          <div>
            <Label className="text-xs">Body</Label>
            <Input
              type="number"
              min={0}
              max={10}
              value={item.points}
              onChange={(e) => onUpdateItem({ points: Number(e.target.value) || 0 })}
            />
            <div className="flex gap-1.5 mt-2">
              {[1, 2, 3, 5].map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={item.points === n ? "default" : "outline"}
                  size="sm"
                  className="h-7 px-2 text-xs flex-1"
                  onClick={() => onUpdateItem({ points: n })}
                >
                  {n} {pointsLabel(n)}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div>
          <Label className="text-xs">Čas (s)</Label>
          <Input
            type="number"
            min={0}
            value={item.timeEstimateSec}
            onChange={(e) => onUpdateItem({ timeEstimateSec: Number(e.target.value) || 0 })}
          />
        </div>
      </div>

      <div>
        <Label className="text-xs">Obtížnost</Label>
        <Select
          value={item.difficulty}
          onValueChange={(v) => onUpdateItem({ difficulty: v as Difficulty })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="easy">Lehká</SelectItem>
            <SelectItem value="medium">Střední</SelectItem>
            <SelectItem value="hard">Těžká</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {item.type === "mcq" && (
        <div>
          <Label className="text-xs mb-1 block">Volby (zaškrtni správnou)</Label>
          {(item.choices ?? []).map((c, idx) => {
            const correct = answerKey?.correctAnswer === c;
            return (
              <div key={idx} className="flex gap-2 mb-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateKey({ correctAnswer: c })}
                  className={`shrink-0 w-7 h-7 rounded-full border flex items-center justify-center text-xs ${
                    correct ? "bg-primary border-primary text-primary-foreground" : "border-border"
                  }`}
                  title="Označit jako správnou"
                >
                  {correct ? "✓" : ""}
                </button>
                <Input
                  value={c}
                  onChange={(e) => {
                    const next = [...(item.choices ?? [])];
                    next[idx] = e.target.value;
                    onUpdateItem({ choices: next });
                    if (correct) onUpdateKey({ correctAnswer: e.target.value });
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const next = (item.choices ?? []).filter((_, i) => i !== idx);
                    onUpdateItem({ choices: next });
                  }}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onUpdateItem({ choices: [...(item.choices ?? []), "Nová volba"] })}
          >
            <Plus className="w-3 h-3 mr-1" /> Přidat volbu
          </Button>
        </div>
      )}

      {item.type === "true_false" && (
        <div>
          <Label className="text-xs mb-1 block">Správná odpověď</Label>
          <Select
            value={String(answerKey?.correctAnswer ?? "true")}
            onValueChange={(v) => onUpdateKey({ correctAnswer: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Pravda</SelectItem>
              <SelectItem value="false">Nepravda</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {item.type === "fill_blank" && (
        <div>
          <Label className="text-xs">Text s ___ (3 podtržítka jako mezera)</Label>
          <Textarea
            value={item.blankText ?? ""}
            onChange={(e) => onUpdateItem({ blankText: e.target.value })}
            rows={3}
          />
          <Label className="text-xs mt-2">Správná odpověď (oddělená čárkami pro více mezer)</Label>
          <Input
            value={Array.isArray(answerKey?.correctAnswer) ? answerKey?.correctAnswer.join(", ") : (answerKey?.correctAnswer as string ?? "")}
            onChange={(e) =>
              onUpdateKey({
                correctAnswer: e.target.value.includes(",")
                  ? e.target.value.split(",").map((s) => s.trim())
                  : e.target.value,
              })
            }
          />
        </div>
      )}

      {item.type === "matching" && (
        <div>
          <Label className="text-xs mb-1 block">Páry</Label>
          {(item.matchPairs ?? []).map((p, idx) => (
            <div key={idx} className="flex gap-1 mb-1.5">
              <Input
                value={p.left}
                onChange={(e) => {
                  const next = [...(item.matchPairs ?? [])];
                  next[idx] = { ...next[idx], left: e.target.value };
                  onUpdateItem({ matchPairs: next });
                  onUpdateKey({ correctAnswer: next.map((x) => `${x.left}=${x.right}`) });
                }}
                placeholder="Levý"
              />
              <Input
                value={p.right}
                onChange={(e) => {
                  const next = [...(item.matchPairs ?? [])];
                  next[idx] = { ...next[idx], right: e.target.value };
                  onUpdateItem({ matchPairs: next });
                  onUpdateKey({ correctAnswer: next.map((x) => `${x.left}=${x.right}`) });
                }}
                placeholder="Pravý"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = (item.matchPairs ?? []).filter((_, i) => i !== idx);
                  onUpdateItem({ matchPairs: next });
                  onUpdateKey({ correctAnswer: next.map((x) => `${x.left}=${x.right}`) });
                }}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const next = [...(item.matchPairs ?? []), { left: "", right: "" }];
              onUpdateItem({ matchPairs: next });
              onUpdateKey({ correctAnswer: next.map((x) => `${x.left}=${x.right}`) });
            }}
          >
            <Plus className="w-3 h-3 mr-1" /> Přidat pár
          </Button>
        </div>
      )}

      {item.type === "ordering" && (
        <div>
          <Label className="text-xs mb-1 block">Položky (ve správném pořadí)</Label>
          {(item.orderItems ?? []).map((o, idx) => (
            <div key={idx} className="flex gap-1 mb-1.5">
              <span className="text-xs text-muted-foreground self-center w-4">{idx + 1}.</span>
              <Input
                value={o}
                onChange={(e) => {
                  const next = [...(item.orderItems ?? [])];
                  next[idx] = e.target.value;
                  onUpdateItem({ orderItems: next });
                  onUpdateKey({ correctAnswer: next });
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = (item.orderItems ?? []).filter((_, i) => i !== idx);
                  onUpdateItem({ orderItems: next });
                  onUpdateKey({ correctAnswer: next });
                }}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const next = [...(item.orderItems ?? []), "Nová položka"];
              onUpdateItem({ orderItems: next });
              onUpdateKey({ correctAnswer: next });
            }}
          >
            <Plus className="w-3 h-3 mr-1" /> Přidat položku
          </Button>
        </div>
      )}

      {item.type === "short_answer" && (
        <div>
          <Label className="text-xs">Správná odpověď</Label>
          <Input
            value={(answerKey?.correctAnswer as string) ?? ""}
            onChange={(e) => onUpdateKey({ correctAnswer: e.target.value })}
          />
          <Label className="text-xs mt-2">Vysvětlení (volitelné)</Label>
          <Textarea
            value={answerKey?.explanation ?? ""}
            onChange={(e) => onUpdateKey({ explanation: e.target.value })}
            rows={2}
          />
        </div>
      )}

      {item.type === "open_answer" && (
        <div>
          <Label className="text-xs">Hodnotící kritéria (rubric)</Label>
          <Textarea
            value={answerKey?.rubric ?? ""}
            onChange={(e) => onUpdateKey({ rubric: e.target.value })}
            rows={3}
          />
        </div>
      )}

      {item.type === "offline_activity" && (
        <div className="space-y-3 rounded-lg border border-dashed border-accent/40 bg-accent/5 p-3">
          <div>
            <Label className="text-xs">Režim aktivity</Label>
            <Select
              value={item.offlineMode ?? "discussion"}
              onValueChange={(v) => onUpdateItem({ offlineMode: v as OfflineMode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(OFFLINE_MODE_LABELS) as [OfflineMode, string][]).map(([k, label]) => (
                  <SelectItem key={k} value={k}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Velikost skupiny</Label>
              <Select
                value={item.groupSize ?? "class"}
                onValueChange={(v) => onUpdateItem({ groupSize: v as GroupSize })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(GROUP_SIZE_LABELS) as [GroupSize, string][]).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Délka (min)</Label>
              <Input
                type="number"
                min={0}
                value={item.durationMin ?? 0}
                onChange={(e) =>
                  onUpdateItem({
                    durationMin: Number(e.target.value) || 0,
                    timeEstimateSec: (Number(e.target.value) || 0) * 60,
                  })
                }
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Pokyny pro hodnocení (volitelné)</Label>
            <Textarea
              value={answerKey?.rubric ?? ""}
              onChange={(e) => onUpdateKey({ rubric: e.target.value })}
              rows={2}
              placeholder="Např. body za aktivní účast, splnění zadání…"
            />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Offline aktivity probíhají mimo zařízení. Studenti je v online přehrávači uvidí jako
            informativní kartu, body přiděluje učitel ručně.
          </p>
        </div>
      )}

      {item.type === "section_header" && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Nadpis sekce. Vyplňte název v poli „Otázka" výše. Bez bodů a bez odpovědi.
        </div>
      )}

      {item.type === "spacer" && (
        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <Label className="text-xs" htmlFor="ws-spacer-mm">Výška mezery (mm, 5–100)</Label>
          <Input
            id="ws-spacer-mm"
            type="number"
            min={5}
            max={100}
            value={item.spacerMm ?? 10}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isFinite(n)) return;
              onUpdateItem({ spacerMm: Math.max(5, Math.min(100, Math.round(n))) });
            }}
          />
          <p className="text-xs text-muted-foreground">Volné místo mezi bloky. Nečísluje se, nemá body a není v klíči.</p>
        </div>
      )}

      {item.type === "page_break" && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Další blok začne v tisku, PDF i náhledu na nové straně. Nečísluje se, nemá body a není v klíči.
        </div>
      )}

      {item.type !== "page_break" && (
        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-xs font-semibold">Tisk a stránky</p>
          <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">
            Začít na nové straně
            <Switch checked={!!item.startOnNewPage} onCheckedChange={(v) => onUpdateItem({ startOnNewPage: v || undefined })} />
          </label>
          <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">
            Nedělit mezi strany
            <Switch checked={!!item.keepTogether} onCheckedChange={(v) => onUpdateItem({ keepTogether: v || undefined })} />
          </label>
          <p className="text-xs text-muted-foreground">Nadpis sekce se vždy přesune s následujícím blokem. Řádky pro psaní se nedělí.</p>
        </div>
      )}

      {item.type === "blank_box" && (
        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Výška (mm)</Label>
              <Input
                type="number"
                min={BLANK_BOX_MIN_MM}
                max={BLANK_BOX_MAX_MM}
                value={getBlankBoxHeightMm(item)}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  onUpdateItem({ heightMm: Math.max(BLANK_BOX_MIN_MM, Math.min(BLANK_BOX_MAX_MM, Math.round(n))) });
                }}
              />
            </div>
            <div>
              <Label className="text-xs">Pozadí</Label>
              <Select value={item.blankStyle ?? "none"} onValueChange={(v) => onUpdateItem({ blankStyle: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Čisté</SelectItem>
                  <SelectItem value="lines">Linky</SelectItem>
                  <SelectItem value="grid">Mřížka</SelectItem>
                  <SelectItem value="dots">Tečky</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Popisek (volitelné)</Label>
            <Input value={item.prompt ?? ""} onChange={(e) => onUpdateItem({ prompt: e.target.value })} placeholder="Např. Nakresli…" />
          </div>
          <p className="text-xs text-muted-foreground">Nečísluje se a nemá body. V tisku se nerozdělí mezi stránky.</p>
        </div>
      )}

      {item.type === "write_lines" && (
        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Počet řádků</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={getWriteLineCount(item)}
                onChange={(e) =>
                  onUpdateItem(createWriteLinePatch(item, Number(e.target.value)))
                }
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs" htmlFor={`line-h-${item.id}`}>Výška řádku: {getWriteLineHeightMm(item).toLocaleString("cs-CZ")} mm</Label>
              <input
                id={`line-h-${item.id}`}
                type="range"
                min={WRITE_LINE_HEIGHT_MIN_MM}
                max={WRITE_LINE_HEIGHT_MAX_MM}
                step={0.5}
                value={getWriteLineHeightMm(item)}
                onChange={(e) => {
                  const lineHeightMm = Number(e.target.value);
                  onUpdateItem({ lineHeightMm, ...createWriteLinePatch({ ...item, lineHeightMm }, getWriteLineCount(item)) });
                }}
                className="mt-1 w-full accent-primary"
              />
            </div>
            <div>
              <Label className="text-xs">Styl čáry</Label>
              <Select
                value={item.lineStyle ?? "dotted"}
                onValueChange={(v) => onUpdateItem({ lineStyle: v as any })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dotted">Tečkovaný</SelectItem>
                  <SelectItem value="solid">Plný</SelectItem>
                  <SelectItem value="dashed">Čárkovaný</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      {item.type === "instruction_box" && (
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <div>
            <Label className="text-xs">Ikona</Label>
            <Select
              value={item.instructionIcon ?? "info"}
              onValueChange={(v) => onUpdateItem({ instructionIcon: v as any })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="info">ℹ️ Info</SelectItem>
                <SelectItem value="video">🎥 Video</SelectItem>
                <SelectItem value="write">✏️ Zápis</SelectItem>
                <SelectItem value="discuss">💬 Diskuse</SelectItem>
                <SelectItem value="group">👥 Skupina</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Barva</Label>
            <Select
              value={item.instructionVariant ?? "blue"}
              onValueChange={(v) => onUpdateItem({ instructionVariant: v as any })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="blue">Modrá</SelectItem>
                <SelectItem value="yellow">Žlutá</SelectItem>
                <SelectItem value="green">Zelená</SelectItem>
                <SelectItem value="purple">Fialová</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {item.type === "two_boxes" && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <div>
            <Label className="text-xs">Levý box: nadpis</Label>
            <Input
              value={item.leftTitle ?? ""}
              onChange={(e) => onUpdateItem({ leftTitle: e.target.value })}
            />
            <Label className="text-xs mt-2">Obsah (text nebo „lines:5")</Label>
            <Textarea
              value={item.leftContent ?? ""}
              onChange={(e) => onUpdateItem({ leftContent: e.target.value })}
              rows={3}
            />
          </div>
          <div>
            <Label className="text-xs">Pravý box: nadpis</Label>
            <Input
              value={item.rightTitle ?? ""}
              onChange={(e) => onUpdateItem({ rightTitle: e.target.value })}
            />
            <Label className="text-xs mt-2">Obsah (text nebo „lines:5")</Label>
            <Textarea
              value={item.rightContent ?? ""}
              onChange={(e) => onUpdateItem({ rightContent: e.target.value })}
              rows={3}
            />
          </div>
        </div>
      )}

      {item.type === "qr_link" && (
        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <Label className="text-xs">URL pro QR kód</Label>
          <Input
            value={item.qrUrl ?? ""}
            onChange={(e) => onUpdateItem({ qrUrl: e.target.value })}
            placeholder="https://…"
          />
        </div>
      )}

      {item.type === "flow_steps" && (
        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
          <Label className="text-xs">Kroky (každý řádek = jeden krok)</Label>
          <Textarea
            value={(item.flowSteps ?? []).join("\n")}
            onChange={(e) =>
              onUpdateItem({
                flowSteps: e.target.value.split("\n").filter((s) => s.trim()),
              })
            }
            rows={5}
            placeholder={"Krok 1\nKrok 2\nKrok 3"}
          />
          <div>
            <Label className="text-xs">Směr</Label>
            <Select
              value={item.flowDirection ?? "vertical"}
              onValueChange={(v) => onUpdateItem({ flowDirection: v as any })}
            >
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="vertical">↓ Svisle</SelectItem>
                <SelectItem value="horizontal">→ Vodorovně</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <TableFieldsEditor item={item} onUpdate={onUpdateItem} />

      <MindMapFieldsEditor item={item} answerKey={answerKey} onUpdateItem={onUpdateItem} onUpdateKey={onUpdateKey} />

      <MethodStepsFieldsEditor item={item} onUpdateItem={onUpdateItem} />

      <PracticeExamplesFieldsEditor item={item} onUpdateItem={onUpdateItem} />

      <ActivityBlockEditor item={item} onUpdate={onUpdateItem} hasLesson={false} />

      {!LESSON_VISUAL_TYPES.includes(item.type) && <div className="pt-3 border-t border-border">
        <WorksheetImageField
          label="Obrázek (volitelné)"
          url={item.imageUrl}
          alt={item.imageAlt}
          onChange={(p) => onUpdateItem({
            ...(p.url !== undefined ? { imageUrl: p.url || undefined } : {}),
            ...(p.alt !== undefined ? { imageAlt: p.alt } : {}),
          })}
        />
      </div>}

      {item.type !== "write_lines" && item.type !== "blank_box" && <div className="pt-3 border-t border-border">
        <Label className="text-xs">Odkaz (URL, volitelné)</Label>
        <Input
          value={item.linkUrl ?? ""}
          onChange={(e) => onUpdateItem({ linkUrl: e.target.value || undefined })}
          placeholder="https://…"
          className="flex-1"
        />
        {item.linkUrl && (
          <Input
            className="mt-1"
            value={item.linkLabel ?? ""}
            onChange={(e) => onUpdateItem({ linkLabel: e.target.value || undefined })}
            placeholder="Popisek odkazu (např. 'Otevřít video')"
          />
        )}
      </div>}


      {item.type !== "write_lines" && item.type !== "blank_box" && <div className="pt-3 border-t border-border">
        <Label className="text-xs">Prostor pro odpověď (tisk)</Label>
        <Select
          value={item.answerSpace.type}
          onValueChange={(v) =>
            onUpdateItem({
              answerSpace: { ...item.answerSpace, type: v as any },
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Žádný</SelectItem>
            <SelectItem value="lines">Linky</SelectItem>
            <SelectItem value="grid">Mřížka</SelectItem>
            <SelectItem value="blank">Prázdný box</SelectItem>
          </SelectContent>
        </Select>
        {item.answerSpace.type !== "none" && (
          <div className="grid grid-cols-2 gap-2 mt-1">
            <Input
              type="number"
              value={item.answerSpace.heightMm}
              onChange={(e) =>
                onUpdateItem({
                  answerSpace: { ...item.answerSpace, heightMm: Number(e.target.value) || 0 },
                })
              }
              placeholder="Výška (mm)"
            />
            {item.answerSpace.type === "lines" && (
              <Input
                type="number"
                value={item.answerSpace.lineCount ?? 0}
                onChange={(e) =>
                  onUpdateItem({
                    answerSpace: { ...item.answerSpace, lineCount: Number(e.target.value) || 0 },
                  })
                }
                placeholder="Počet linek"
              />
            )}
          </div>
        )}
      </div>}
    </div>
  );
}


/** Sestavení AI listu po sekcích (typ, počet, body, nadpis) s průběžným součtem. */
export function AiSectionsBuilder({ preset, sections, onPreset, onChange }: {
  preset: SectionPresetId;
  sections: WorksheetSection[];
  onPreset: (id: SectionPresetId) => void;
  onChange: (next: WorksheetSection[]) => void;
}) {
  const totals = sectionTotals(sections);
  const patch = (i: number, p: Partial<WorksheetSection>) => onChange(sections.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Rychlé předvolby</Label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rychlé předvolby">
          {([...Object.keys(SECTION_PRESETS), "custom"] as SectionPresetId[]).map((id) => (
            <Button key={id} type="button" size="sm" variant={preset === id ? "default" : "outline"} aria-pressed={preset === id} onClick={() => onPreset(id)}>
              {id === "custom" ? "Vlastní" : SECTION_PRESETS[id as Exclude<SectionPresetId, "custom">].label}
            </Button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label>Sekce</Label>
        {sections.map((s, i) => (
          <div key={i} className="space-y-2 rounded-lg border p-2" data-testid="ai-section">
            <div className="flex flex-wrap items-center gap-2" data-testid="ai-section-row">
              <Select value={s.type} onValueChange={(v) => patch(i, { type: v as SectionQuestionType })}>
                <SelectTrigger aria-label={`Typ otázek v sekci ${i + 1}`} className="min-w-0 flex-1 basis-40"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover">
                  {SECTION_QUESTION_TYPES.map((t) => <SelectItem key={t} value={t}>{SECTION_TYPE_LABELS[t]}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex shrink-0 gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label="Posunout nahoru" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Posunout dolů" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Odebrat sekci" disabled={sections.length <= 1} onClick={() => onChange(sections.filter((_, j) => j !== i))}>✕</Button>
              </div>
            </div>
            <div className="grid grid-cols-[4.5rem_4.5rem_minmax(0,1fr)] max-[400px]:grid-cols-2 gap-2" data-testid="ai-section-fields">
              <Input type="number" min={1} max={20} aria-label={`Počet otázek v sekci ${i + 1}`} value={s.count}
                onChange={(e) => patch(i, { count: clampSectionCount(e.target.value) })} />
              <Input type="number" min={0} step={0.5} aria-label={`Body za otázku v sekci ${i + 1}`} placeholder="body"
                value={s.pointsPerItem ?? ""} onChange={(e) => patch(i, { pointsPerItem: e.target.value === "" ? null : Number(e.target.value) })} />
              <Input aria-label={`Nadpis sekce ${i + 1}`} placeholder="Nadpis (volitelný)" value={s.title ?? ""} className="min-w-0 max-[400px]:col-span-2"
                onChange={(e) => patch(i, { title: e.target.value })} />
            </div>
          </div>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...sections, { type: "mcq", count: 3, pointsPerItem: 1 }])}>
          + Přidat sekci
        </Button>
        <p className="text-sm font-medium" aria-live="polite" data-testid="ai-sections-total">
          Celkem {totals.questions} otázek · {totals.points} bodů
        </p>
      </div>
    </div>
  );
}
