import { supabase } from "@/integrations/supabase/client";

export type CompletionLessonSource = "textbook_lessons" | "teacher_textbook_lessons";

export function lessonCompletionTable(source: CompletionLessonSource) {
  return source === "teacher_textbook_lessons" ? "teacher_lesson_completions" : "student_lesson_completions";
}

/** Přehledy skládají pouze řádky, které čtenáři dovolí stávající RLS. */
export async function readLessonCompletions(userIds?: string[], lessonIds?: string[]) {
  const batches = await Promise.all((["student_lesson_completions", "teacher_lesson_completions"] as const).map(async (table) => {
    if (userIds?.length === 0 || lessonIds?.length === 0) return { data: [], error: null };
    let query = supabase.from(table).select("user_id, lesson_id, completed_at");
    if (userIds) query = query.in("user_id", userIds);
    if (lessonIds) query = query.in("lesson_id", lessonIds);
    const { data, error } = await query;
    return { data: data ?? [], error };
  }));
  const error = batches.find((batch) => batch.error)?.error ?? null;
  return { data: error ? null : batches.flatMap((batch) => batch.data), error };
}

/** Čte pouze vlastní dokončení a jen pro lekce z odpovídajícího zdroje. */
export async function loadCompletedLessonIds(userId: string, lessons: { id: string; source: CompletionLessonSource }[]): Promise<Set<string>> {
  const batches = await Promise.all((["textbook_lessons", "teacher_textbook_lessons"] as const).map(async (source) => {
    const ids = [...new Set(lessons.filter((lesson) => lesson.source === source).map((lesson) => lesson.id))];
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from(lessonCompletionTable(source)).select("lesson_id").eq("user_id", userId).in("lesson_id", ids);
    if (error) throw error;
    return (data ?? []).map((row) => row.lesson_id);
  }));
  return new Set(batches.flat());
}

/** Výsledek pokusu o uložení dokončení lekce žákem. */
export type LessonCompletionResult =
  | { status: "saved" }
  | { status: "already" }
  | { status: "error"; message: string; retryable: boolean };

/** Chyba není potvrzením dokončení; duplicitu ověřuje saveLessonCompletion čtením. */
export function classifyCompletionError(error: { code?: string | null; message?: string | null } | null): LessonCompletionResult {
  if (!error) return { status: "saved" };
  // Cizí klíč: lekce není v tabulce, na kterou dokončení odkazuje (učitelské lekce).
  if (error.code === "23503") {
    return {
      status: "error",
      retryable: true,
      message: "Lekce není označená jako dokončená: nepodařilo se ji propojit s uložením pokroku. Zkus to znovu. Pokud chyba trvá, napiš učiteli název lekce a pošli snímek této hlášky.",
    };
  }
  if (error.code === "42501") {
    return { status: "error", retryable: true, message: "Lekce není označená jako dokončená: tvůj účet nemá oprávnění uložit dokončení. Zkontroluj přihlášení a zkus to znovu. Pokud chyba trvá, napiš učiteli." };
  }
  return { status: "error", retryable: true, message: "Dokončení lekce se nepodařilo uložit. Zkontroluj připojení a zkus to znovu." };
}

/** Uloží dokončení lekce přihlášeného žáka; nikdy nevyhodí výjimku. */
export async function saveLessonCompletion(lessonId: string | null | undefined, source: CompletionLessonSource = "textbook_lessons"): Promise<LessonCompletionResult> {
  if (!lessonId) return { status: "error", retryable: false, message: "Lekci se nepodařilo rozpoznat. Načti stránku znovu." };
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return { status: "error", retryable: false, message: "Nejsi přihlášený. Přihlas se a zkus to znovu." };
    const table = lessonCompletionTable(source);
    const { error } = await supabase.from(table).insert({ lesson_id: lessonId, user_id: userId });
    if (error?.code === "23505") {
      const existing = await supabase.from(table).select("lesson_id").eq("user_id", userId).eq("lesson_id", lessonId).maybeSingle();
      if (!existing.error && existing.data?.lesson_id === lessonId) return { status: "already" };
    }
    if (error) console.error("Mark complete error:", error);
    return classifyCompletionError(error);
  } catch (e) {
    console.error("Mark complete error:", e);
    return { status: "error", retryable: true, message: "Dokončení lekce se nepodařilo uložit. Zkontroluj připojení a zkus to znovu." };
  }
}

/** Názvy povinných aktivit, které žák ještě nesplnil (v pořadí v lekci). */
export function missingRequiredActivities(
  requiredIndices: number[],
  completed: Set<number>,
  titles: Map<number, string> | undefined,
): string[] {
  return requiredIndices
    .filter((i) => !completed.has(i))
    .map((i, n) => titles?.get(i) || `Aktivita ${n + 1}`);
}

export function missingLabel(count: number): string {
  if (count === 1) return "Chybí ještě 1 povinný úkol";
  if (count >= 2 && count <= 4) return `Chybí ještě ${count} povinné úkoly`;
  return `Chybí ještě ${count} povinných úkolů`;
}
