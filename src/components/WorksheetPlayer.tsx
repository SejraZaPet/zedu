/**
 * WorksheetPlayer — Interactive web renderer for WorksheetSpec.
 *
 * Renders MCQ, matching (keyboard-accessible select), short/open answer,
 * fill_blank, true_false, and ordering items.
 *
 * Features:
 *   - Dual-layer autosave (localStorage + server)
 *   - Submit locks answers (when enabled)
 *   - Keyboard-accessible matching via <select> dropdowns
 *   - Progress bar + item navigation
 */

import { pointsBadgeLabel, progressItems } from "@/lib/worksheet-progress";
import { hasEditableTableCells } from "@/lib/worksheet-table";
import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  ChevronLeft,
  ChevronRight,
  Send,
  Save,
  Loader2,
  CheckCircle2,
  Clock,
  Info,
  ExternalLink,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useWorksheetAutosave, type WorksheetAnswers } from "@/hooks/useWorksheetAutosave";
import { t } from "@/lib/t";
import type { WorkTarget } from "@/lib/worksheet-work";
import { RotateCcw, Hourglass } from "lucide-react";
import { ITEM_RENDERERS } from "@/components/worksheet-items";
import { displayableMatchPairs } from "@/components/worksheet-items/MatchingItem";
import { hasWrittenText } from "@/components/worksheet-items/LayoutBlockItem";
import { scoreMindMap } from "@/lib/mind-map";
import type {
  WorksheetSpec,
  WorksheetVariant,
  WorksheetItem,
  AnswerKeyEntry,
} from "@/lib/worksheet-spec";

// ────────────────── Types ──────────────────

export interface WorksheetPlayerProps {
  spec: WorksheetSpec;
  variantId: string;
  /** Supabase attempt id for server persistence (null = local only) */
  attemptId?: string | null;
  /** Autosave interval in seconds */
  autosaveIntervalSec?: number;
  /** Called when student submits */
  /** Vrácením `false` rodič odevzdání odmítne a list zůstane otevřený. */
  onSubmit?: (answers: WorksheetAnswers, score: number, maxScore: number) => void | boolean | Promise<void | boolean>;
  /** If true, answers are locked (already submitted) */
  locked?: boolean;
  /** Show correct answers after submit */
  showResults?: boolean;
  /** Pre-loaded answers (e.g. from server restore) */
  initialAnswers?: WorksheetAnswers;
  /** Visible explanation shown while locked (e.g. deadline passed) */
  lockedMessage?: string | null;
  /**
   * "paper" (výchozí) = všechny úlohy pod sebou jako stránka A4;
   * "steps" = původní zobrazení po jedné úloze.
   */
  layout?: "paper" | "steps";
  /** Vlastní práce žáka mimo úkol (použije se jen bez attemptId). */
  work?: WorkTarget | null;
}

// ────────────────── Scoring ──────────────────

/** Ručně hodnocené úlohy — do automatického skóre se nepočítají. */
export const MANUAL_ITEM_TYPES = ["open_answer", "offline_activity", "write_lines", "two_boxes", "blank_box", "method_steps", "practice_examples"];
const WRITING_TYPES = new Set(["write_lines", "two_boxes", "blank_box"]);

/** Je položka zodpovězená? Psací bloky jen tehdy, když obsahují text. */
export function isItemAnswered(item: WorksheetItem, value: unknown): boolean {
  if (WRITING_TYPES.has(item.type)) return hasWrittenText(value);
  if (item.type === "table" || item.type === "mind_map" || item.type === "method_steps" || item.type === "practice_examples") return Array.isArray(value) && value.some((v) => String(v ?? "").trim() !== "");
  return value !== undefined && value !== "" && value !== null;
}

export function scoreWorksheet(
  items: WorksheetItem[],
  answers: WorksheetAnswers,
  answerKey: AnswerKeyEntry[],
): { score: number; maxScore: number; perItem: Record<string, { correct: boolean; points: number }> } {
  let score = 0;
  const maxScore = items.reduce((s, it) => s + it.points, 0);
  const perItem: Record<string, { correct: boolean; points: number }> = {};

  const keyMap = new Map(answerKey.map((k) => [k.itemId, k]));

  for (const item of items) {
    const key = keyMap.get(item.id);
    const answer = answers[item.id];
    if (WRITING_TYPES.has(item.type)) {
      perItem[item.id] = { correct: false, points: 0 };
      continue;
    }
    if (!key || answer === undefined || answer === null || answer === "") {
      perItem[item.id] = { correct: false, points: 0 };
      continue;
    }

    let correct = false;
    const ca = key.correctAnswer;

    if (item.type === "mind_map") {
      const r = scoreMindMap(answer, ca, item.points);
      perItem[item.id] = { correct: r.allCorrect, points: r.points };
      score += r.points;
      continue;
    }

    switch (item.type) {
      case "mcq":
      case "true_false":
        correct = String(answer).trim().toLowerCase() === String(ca).trim().toLowerCase();
        break;
      case "fill_blank":
        if (Array.isArray(ca)) {
          const userBlanks = Array.isArray(answer) ? answer : [answer];
          correct = ca.every((c, i) => String(userBlanks[i] ?? "").trim().toLowerCase() === c.trim().toLowerCase());
        } else {
          correct = String(answer).trim().toLowerCase() === String(ca).trim().toLowerCase();
        }
        break;
      case "matching":
        if (Array.isArray(ca) && Array.isArray(answer)) {
          correct = ca.length === answer.length && ca.every((c, i) => c === answer[i]);
        }
        break;
      case "ordering":
        if (Array.isArray(ca) && Array.isArray(answer)) {
          correct = ca.length === answer.length && ca.every((c, i) => c === answer[i]);
        }
        break;
      case "short_answer":
        correct = String(answer).trim().toLowerCase() === String(ca).trim().toLowerCase();
        break;
      case "open_answer":
        // open answers need manual grading — auto-score as 0
        correct = false;
        break;
      case "offline_activity":
        // offline activities are not auto-scored — points awarded manually by teacher
        correct = false;
        break;
      case "method_steps":
      case "practice_examples":
        // metodické bloky se hodnotí ručně (jako otevřená odpověď)
        correct = false;
        break;
    }

    perItem[item.id] = { correct, points: correct ? item.points : 0 };
    if (correct) score += item.points;
  }

  return { score, maxScore, perItem };
}

// ────────────────── Component ──────────────────

const TYPE_LABELS: Record<string, string> = {
  mcq: "Výběr z možností",
  fill_blank: "Doplňovačka",
  true_false: "Pravda / Nepravda",
  matching: "Spojování",
  ordering: "Seřazení",
  short_answer: "Krátká odpověď",
  open_answer: "Otevřená odpověď",
  offline_activity: "Offline aktivita",
  method_steps: "Postup podle metody",
  practice_examples: "Příklady z praxe",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  hard: "bg-red-100 text-red-800",
};

export default function WorksheetPlayer({
  spec,
  variantId,
  attemptId = null,
  autosaveIntervalSec = 10,
  onSubmit,
  locked = false,
  showResults = false,
  initialAnswers,
  lockedMessage = null,
  layout = "paper",
  work = null,
}: WorksheetPlayerProps) {
  const variant = useMemo(
    () => spec.variants.find((v) => v.variantId === variantId),
    [spec, variantId],
  );
  const answerKey = useMemo(() => spec.answerKeys[variantId] ?? [], [spec, variantId]);

  const ownWork = !attemptId && work ? work : null;
  const storageKey = ownWork
    ? `ws-work-${ownWork.worksheetId}-${ownWork.studentId}-${variantId}`
    : `ws-${spec.metadata.lessonPlanId ?? "local"}-${variantId}-${attemptId ?? "draft"}`;

  const {
    answers,
    currentIndex,
    setAnswer,
    setCurrentIndex,
    isSaving,
    lastSavedAt,
    flushNow,
    restore,
    workStatus,
    workResult,
    submitOwnWork,
    startOver,
  } = useWorksheetAutosave({
    storageKey,
    attemptId,
    intervalSec: autosaveIntervalSec,
    editable: !locked,
    work: ownWork,
  });

  const [submitted, setSubmitted] = useState(locked);
  // Keep the visual lock in sync with the parent (e.g. deadline passes mid-attempt)
  useEffect(() => {
    if (locked) setSubmitted(true);
  }, [locked]);
  const [results, setResults] = useState<ReturnType<typeof scoreWorksheet> | null>(null);
  // Vlastní práce: odevzdaná verze obnovená ze serveru → zamknout a ukázat výsledek.
  useEffect(() => {
    if (!ownWork) return;
    if (workStatus === "submitted") setSubmitted(true);
    if (workStatus === "draft" && !locked) {
      setSubmitted(false);
      setResults(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workStatus]);

  // Restore on mount
  useEffect(() => {
    if (initialAnswers) {
      Object.entries(initialAnswers).forEach(([k, v]) => setAnswer(k, v));
    } else {
      restore();
    }
  }, []);

  if (!variant) {
    return <div className="p-8 text-center text-muted-foreground">Varianta „{variantId}" nenalezena.</div>;
  }

  // Zalomení stránky a mezera jsou jen tiskové rozvržení – žák je online nevidí.
  const allItems = variant.items.filter((it) => it.type !== "page_break" && it.type !== "spacer");

  // Bloky s tagy "section_heading" a "instruction" jsou pouze vizuální / informační.
  // Vyřazujeme je z navigace i ze score; renderují se jako kontext nad nejbližší další otázkou.
  const isNonInteractive = (it: WorksheetItem) =>
    !!it.tags?.includes("section_heading") ||
    !!it.tags?.includes("instruction") ||
    !!it.tags?.includes("lesson_visual") ||
    (it.type === "table" && !hasEditableTableCells(it)) ||
    ["section_header", "instruction_box", "image", "image_text", "gallery", "callout"].includes(it.type);

  const items = allItems.filter((it) => !isNonInteractive(it));
  const item = items[currentIndex];
  const totalItems = items.length;

  // Najdi non-interactive bloky které mají být zobrazeny nad aktuální otázkou
  // (vše mezi předchozí interaktivní otázkou exklusivně a aktuální otázkou exklusivně).
  const contextHeadings = useMemo<WorksheetItem[]>(() => {
    if (!item) return [];
    const currentRealIdx = allItems.findIndex((it) => it.id === item.id);
    if (currentRealIdx < 0) return [];
    // hledej zpět do nejbližší interaktivní otázky (exclusive)
    let start = currentRealIdx - 1;
    while (start >= 0 && isNonInteractive(allItems[start])) start--;
    // start nyní ukazuje na předchozí interaktivní otázku (nebo -1)
    return allItems.slice(start + 1, currentRealIdx);
  }, [allItems, item?.id]);

  const counted = progressItems(items);
  const answeredCount = counted.filter((it) => isItemAnswered(it, answers[it.id])).length;
  const progressTotal = counted.length;
  const progressPct = progressTotal > 0 ? (answeredCount / progressTotal) * 100 : 0;

  const itemResult = results?.perItem[item?.id];

  // ── Handlers ──

  const handleSubmit = async () => {
    if (submitted) return;
    await flushNow();
    const res = scoreWorksheet(items, answers, answerKey);
    // Rodič může odevzdání odmítnout (např. nedokončené povinné aktivity lekce).
    const ok = await onSubmit?.(answers, res.score, res.maxScore);
    if (ok === false) return;
    if (ownWork) {
      const saved = await submitOwnWork(res.score, res.maxScore);
      if (!saved) {
        toast({ title: "Uložení se nepovedlo", description: "Zkus to prosím znovu.", variant: "destructive" });
        return;
      }
    }
    setResults(res);
    setSubmitted(true);
    toast({
      title: t("student.toasts.submitted.title"),
      description: t("student.states.scoreResult", res.score, res.maxScore),
    });
  };

  const handleSaveNow = async () => {
    await flushNow();
    toast({ title: t("student.toasts.saved.title"), description: t("student.toasts.saved.description") });
  };

  // ── Item Renderer (delegated to registry) ──

  const renderItemBody = (it: WorksheetItem) => {
    const Renderer = ITEM_RENDERERS[it.type];
    if (!Renderer) return <p className="text-muted-foreground text-sm">Nepodporovaný typ úlohy.</p>;
    return (
      <Renderer
        item={it.type === "matching" ? { ...it, matchPairs: displayableMatchPairs(it.matchPairs) } : it}
        value={answers[it.id]}
        onChange={(v) => setAnswer(it.id, v)}
        disabled={submitted}
        showResults={showResults && !!results}
        answerKeyEntry={answerKey.find((k) => k.itemId === it.id)}
      />
    );
  };

  const pendingManual = items.filter((it) => MANUAL_ITEM_TYPES.includes(it.type)).length;
  const effectiveResults =
    results ??
    (submitted && ownWork && workStatus === "submitted"
      ? scoreWorksheet(items, answers, answerKey)
      : null);
  const shownScore = results
    ? { score: results.score, maxScore: results.maxScore }
    : workResult ?? (effectiveResults ? { score: effectiveResults.score, maxScore: effectiveResults.maxScore } : null);

  const handleStartOver = () => {
    startOver();
    setResults(null);
    setSubmitted(false);
  };

  // ── Layout: papír A4 (výchozí) ──

  if (layout === "paper") {
    const fmtPts = (n: number) => `${n} ${n === 1 ? "bod" : n < 5 ? "body" : "bodů"}`;
    return (
      <div className="space-y-4">
        {/* Postup — lepkavý pruh nad papírem */}
        <div className="sticky top-[70px] z-10 mx-auto max-w-[210mm] rounded-lg border border-border bg-background/95 px-4 py-2 backdrop-blur">
          <div className="flex items-center gap-3">
            <Progress value={progressPct} className="flex-1 h-2" aria-label="Postup" />
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              Vyplněno {answeredCount}/{progressTotal}
            </span>
            {isSaving && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
            {lastSavedAt && !isSaving && <Save className="h-3 w-3 text-muted-foreground" aria-label="Uloženo" />}
          </div>
        </div>

        {locked && lockedMessage && (
          <div role="alert" className="mx-auto max-w-[210mm] rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive">
            {lockedMessage}
          </div>
        )}

        <article
          className="mx-auto w-full max-w-[210mm] min-h-[297mm] rounded-sm border border-border bg-card text-card-foreground shadow-md px-6 py-8 sm:px-[18mm] sm:py-[16mm] text-[11pt] leading-relaxed"
          aria-label={spec.header.title}
        >
          <header className="border-b-2 border-foreground/80 pb-3 mb-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">{spec.header.title}</h2>
                {spec.header.subtitle && <p className="text-sm text-muted-foreground">{spec.header.subtitle}</p>}
              </div>
              {spec.header.variantLabel && (
                <Badge variant="outline" className="text-xs font-semibold">{spec.header.variantLabel}</Badge>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {spec.header.subject && <span>{spec.header.subject}</span>}
              <span>{fmtPts(spec.metadata.totalPoints)}</span>
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />~{spec.metadata.totalTimeMin} min</span>
            </div>
            {spec.header.instructions && (
              <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm">{spec.header.instructions}</p>
            )}
          </header>

          <div className="space-y-6">
            {allItems.map((it) => {
              if (it.tags?.includes("section_heading")) {
                return (
                  <h3 key={it.id} className="pt-2 text-lg font-bold border-b border-border pb-1">{it.prompt}</h3>
                );
              }
              if (it.tags?.includes("instruction")) {
                return (
                  <div key={it.id} className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm">
                    <Info className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>{it.prompt}</span>
                  </div>
                );
              }
              if (isNonInteractive(it)) {
                return <div key={it.id}>{renderItemBody(it)}</div>;
              }
              const r = effectiveResults?.perItem[it.id];
              const manual = MANUAL_ITEM_TYPES.includes(it.type);
              return (
                <section
                  key={it.id}
                  aria-labelledby={`ws-q-${it.id}`}
                  className={`break-inside-avoid space-y-3 ${r && showResults && !manual ? (r.correct ? "border-l-4 border-green-500 pl-3" : "border-l-4 border-red-300 pl-3") : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p id={`ws-q-${it.id}`} className="font-semibold">
                      {it.prompt}
                    </p>
                    {spec.renderConfig.showPoints && pointsBadgeLabel(it.points) && (
                      <span className="text-xs text-muted-foreground whitespace-nowrap">[{pointsBadgeLabel(it.points)}]</span>
                    )}
                  </div>
                  {it.imageUrl && (
                    <img src={it.imageUrl} alt={it.imageAlt || ""} className="rounded border border-border max-h-80 w-auto" />
                  )}
                  {it.linkUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a href={it.linkUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-4 w-4 mr-1" />{it.linkLabel || it.linkUrl}
                      </a>
                    </Button>
                  )}
                  {renderItemBody(it)}
                  {submitted && manual && (
                    <p className="text-xs flex items-center gap-1 text-muted-foreground">
                      <Hourglass className="h-3.5 w-3.5" /> Čeká na ohodnocení
                    </p>
                  )}
                  {showResults && r && !manual && (
                    <div className={`text-sm p-2 rounded ${r.correct ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                      {r.correct ? (
                        <span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Správně (+{r.points} b.)</span>
                      ) : (
                        <span>Špatně — správná odpověď: <strong>{String(answerKey.find((k) => k.itemId === it.id)?.correctAnswer ?? "")}</strong></span>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <footer className="mt-10 border-t border-border pt-5 space-y-3">
            {submitted && shownScore ? (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-center space-y-1" role="status">
                <p className="text-lg font-bold">{shownScore.score} / {shownScore.maxScore} bodů</p>
                <p className="text-sm text-muted-foreground">
                  {Math.round((shownScore.score / Math.max(shownScore.maxScore, 1)) * 100)} %
                </p>
                {pendingManual > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {pendingManual === 1 ? "1 úloha čeká" : `${pendingManual} úlohy čekají`} na ohodnocení učitelem.
                  </p>
                )}
                {ownWork && !locked && (
                  <Button variant="outline" size="sm" className="mt-2" onClick={handleStartOver}>
                    <RotateCcw className="h-4 w-4 mr-1" /> Začít znovu
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="ghost" size="sm" onClick={handleSaveNow} disabled={submitted}>
                  <Save className="h-4 w-4 mr-1" /> {t("student.toasts.saved.title")}
                </Button>
                <Button size="lg" disabled={submitted} onClick={handleSubmit}>
                  <Send className="h-4 w-4 mr-1" /> Dokončit
                </Button>
              </div>
            )}
          </footer>
        </article>
      </div>
    );
  }

  // ── Layout: po jedné úloze ("steps") ──

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-foreground">{spec.header.title}</h2>
            {spec.header.subtitle && (
              <p className="text-sm text-muted-foreground">{spec.header.subtitle}</p>
            )}
          </div>
          {spec.header.variantLabel && (
            <Badge variant="outline" className="text-xs font-semibold">
              {spec.header.variantLabel}
            </Badge>
          )}
        </div>

        {/* Progress */}
        <div className="flex items-center gap-3">
          <Progress value={progressPct} className="flex-1 h-2" />
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {answeredCount}/{progressTotal}
          </span>
          {isSaving && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
          {lastSavedAt && !isSaving && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Save className="h-3 w-3" />
            </span>
          )}
        </div>

        {/* Meta tags */}
        <div className="flex gap-2 flex-wrap">
          <Badge variant="secondary" className="text-xs">
            {spec.header.subject}
          </Badge>
          <Badge variant="secondary" className="text-xs">
            {spec.metadata.totalPoints} bodů
          </Badge>
          <Badge variant="secondary" className="text-xs flex items-center gap-1">
            <Clock className="h-3 w-3" />
            ~{spec.metadata.totalTimeMin} min
          </Badge>
        </div>
      </div>

      {locked && lockedMessage && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive">
          {lockedMessage}
        </div>
      )}

      {/* Instructions */}
      {spec.header.instructions && !submitted && (
        <Card className="border-border bg-muted/30">
          <CardContent className="p-4 text-sm text-muted-foreground">
            {spec.header.instructions}
          </CardContent>
        </Card>
      )}

      {/* Section headings & instructions příslušející k aktuální otázce (kontext nad otázkou) */}
      {contextHeadings.map((h) => {
        if (h.tags?.includes("section_heading")) {
          return (
            <div key={h.id} className="pt-2">
              <h3 className="text-lg font-bold text-foreground border-b border-border pb-1">
                {h.prompt}
              </h3>
            </div>
          );
        }
        if (h.tags?.includes("instruction")) {
          return (
            <Card key={h.id} className="border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/30">
              <CardContent className="p-3 flex items-start gap-2 text-sm text-amber-900 dark:text-amber-100">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{h.prompt}</span>
              </CardContent>
            </Card>
          );
        }
        return <div key={h.id}>{renderItemBody(h)}</div>;
      })}

      {/* Current Item */}
      {item && (
        <Card className={`border ${itemResult ? (itemResult.correct ? "border-green-500" : "border-red-300") : "border-border"}`}>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {TYPE_LABELS[item.type] ?? item.type}
                </Badge>
                {spec.renderConfig.showDifficulty && (
                  <Badge className={`text-xs ${DIFFICULTY_COLORS[item.difficulty] ?? ""}`}>
                    {item.difficulty}
                  </Badge>
                )}
              </div>
              {spec.renderConfig.showPoints && pointsBadgeLabel(item.points) && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  [{pointsBadgeLabel(item.points)}]
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-foreground">{item.prompt}</p>

            {item.imageUrl && (
              <img
                src={item.imageUrl}
                alt={item.imageAlt || ""}
                className="rounded-lg border border-border max-h-80 w-auto"
              />
            )}

            {item.linkUrl && (
              <Button variant="outline" asChild>
                <a href={item.linkUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4 mr-1" />
                  {item.linkLabel || item.linkUrl}
                </a>
              </Button>
            )}

            {renderItemBody(item)}

            {/* Result feedback */}
            {showResults && itemResult && (
              <div className={`text-sm p-3 rounded-lg ${itemResult.correct ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                {itemResult.correct ? (
                  <span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Správně (+{itemResult.points} b.)</span>
                ) : (
                  <span>Špatně — správná odpověď: <strong>{String(answerKey.find((k) => k.itemId === item.id)?.correctAnswer ?? "")}</strong></span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex(currentIndex - 1)}
        >
          <ChevronLeft className="h-4 w-4 mr-1" /> {t("student.buttons.previousItem")}
        </Button>

        <div className="flex gap-1 overflow-x-auto max-w-[200px]">
          {items.map((it, i) => (
            <button
              key={it.id}
              onClick={() => setCurrentIndex(i)}
              className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
                i === currentIndex
                  ? "bg-primary text-primary-foreground"
                  : isItemAnswered(it, answers[it.id])
                    ? "bg-primary/20 text-primary"
                    : "bg-muted text-muted-foreground"
              }`}
              aria-label={`Úloha ${i + 1}`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        {currentIndex < totalItems - 1 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentIndex(currentIndex + 1)}
          >
            {t("student.buttons.nextItem")} <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={submitted}
            onClick={handleSubmit}
          >
            <Send className="h-4 w-4 mr-1" /> {t("student.buttons.finishWorksheet")}
          </Button>
        )}
      </div>

      {/* Results summary */}
      {submitted && results && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 text-center space-y-1">
            <p className="text-lg font-bold text-foreground">
              {results.score} / {results.maxScore} bodů
            </p>
            <p className="text-sm text-muted-foreground">
              {Math.round((results.score / Math.max(results.maxScore, 1)) * 100)} %
            </p>
          </CardContent>
        </Card>
      )}

      {/* Manual save */}
      {!submitted && (
        <div className="flex justify-center">
          <Button variant="ghost" size="sm" onClick={handleSaveNow}>
            <Save className="h-4 w-4 mr-1" /> {t("student.toasts.saved.title")}
          </Button>
        </div>
      )}
    </div>
  );
}
