import { supabase } from "@/integrations/supabase/client";
import { attachLessonRef, readLessonRef } from "@/lib/presentation-lesson-ref";

export type LessonSourceType = "teacher" | "global";

export interface LessonPresentationRow {
  id: string;
  title: string;
  slides: any[] | null;
  teacher_id: string;
  lesson_id: string | null;
  source_lesson_id: string | null;
  updated_at: string | null;
  created_at: string | null;
}

export interface LessonPresentationItem {
  id: string;
  title: string;
  slideCount: number;
  updatedAt: string | null;
  kind: "generated" | "custom";
}

/** Vygenerovaná z lekce = snímky nesou `presentationSource: "lesson"` (přegenerovávají se). */
export function presentationKind(slides: any[] | null | undefined): "generated" | "custom" {
  return Array.isArray(slides) && slides.some((s) => s?.presentationSource === "lesson") ? "generated" : "custom";
}

/**
 * Propojení s lekcí: přímé (`lesson_id`/`source_lesson_id`, snímky se tvoří z lekce)
 * nebo vlastní upravitelná kopie s `lessonRef` na prvním slidu (sloupce zůstávají prázdné,
 * aby se kopie dala editovat a nepřegenerovala se).
 */
export function linkKind(r: Pick<LessonPresentationRow, "lesson_id" | "source_lesson_id" | "slides">, lessonId: string): "generated" | "custom" | null {
  if (r.lesson_id === lessonId || r.source_lesson_id === lessonId) return "generated";
  if (readLessonRef(r.slides)?.id === lessonId) return "custom";
  return null;
}

/**
 * Jen prezentace přihlášeného učitele propojené s lekcí (lesson_id nebo source_lesson_id),
 * nejnovější první. Cizí řádky se zahodí i kdyby je RLS vrátila (sdílené kolegy).
 */
export function toLessonPresentationItems(rows: LessonPresentationRow[], lessonId: string, userId: string): LessonPresentationItem[] {
  const seen = new Set<string>();
  return rows
    .filter((r) => r.teacher_id === userId && linkKind(r, lessonId) !== null)
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .sort((a, b) => (b.updated_at ?? b.created_at ?? "").localeCompare(a.updated_at ?? a.created_at ?? ""))
    .map((r) => ({
      id: r.id,
      title: r.title || "Bez názvu",
      slideCount: Array.isArray(r.slides) ? r.slides.length : 0,
      updatedAt: r.updated_at ?? r.created_at,
      kind: linkKind(r, lessonId) as "generated" | "custom",
    }));
}

/** Řádek, který „Spustit prezentaci“ z lekce aktualizuje: vygenerovaný, jinak nejnovější. */
export function pickGeneratedRow<T extends { slides: any[] | null }>(rows: T[]): T | null {
  if (!rows.length) return null;
  return rows.find((r) => presentationKind(r.slides) === "generated") ?? rows[0];
}

/** Upravitelná kopie z lekce: odkaz jen v `lessonRef`, sloupce vazby zůstávají prázdné. */
export function withLessonRef(slides: any[], lessonId: string, title: string, sourceType: LessonSourceType) {
  return attachLessonRef(slides, { id: lessonId, title, source: sourceType === "teacher" ? "teacher" : "catalog" });
}

export async function fetchLessonPresentations(lessonId: string): Promise<LessonPresentationItem[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("teacher_presentations" as any)
    .select("id, title, slides, teacher_id, lesson_id, source_lesson_id, updated_at, created_at")
    .eq("teacher_id", user.id)
    .or(`lesson_id.eq.${lessonId},source_lesson_id.eq.${lessonId},slides->0->lessonRef->>id.eq.${lessonId}`);
  if (error) throw error;
  return toLessonPresentationItems((data ?? []) as any, lessonId, user.id);
}
