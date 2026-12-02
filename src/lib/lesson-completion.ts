import { supabase } from "@/integrations/supabase/client";

/** Výsledek pokusu o uložení dokončení lekce žákem. */
export type LessonCompletionResult =
  | { status: "saved" }
  | { status: "already" }
  | { status: "error"; message: string; retryable: boolean };

/** Převede chybu zápisu do `student_lesson_completions` na srozumitelný výsledek. */
export function classifyCompletionError(error: { code?: string | null; message?: string | null } | null): LessonCompletionResult {
  if (!error) return { status: "saved" };
  // Unikátní (user_id, lesson_id): lekce už je dokončená – pro žáka úspěch.
  if (error.code === "23505") return { status: "already" };
  // Cizí klíč: lekce není v tabulce, na kterou dokončení odkazuje (učitelské lekce).
  if (error.code === "23503") {
    return {
      status: "error",
      retryable: false,
      message: "Tvoje aktivity jsou uložené, ale dokončení této lekce se zatím nedá uložit. Řekni to prosím učiteli.",
    };
  }
  if (error.code === "42501") {
    return { status: "error", retryable: false, message: "Dokončení lekce teď nemůžeš uložit. Zkontroluj, že jsi přihlášený pod svým účtem." };
  }
  return { status: "error", retryable: true, message: "Dokončení lekce se nepodařilo uložit. Zkontroluj připojení a zkus to znovu." };
}

/** Uloží dokončení lekce přihlášeného žáka; nikdy nevyhodí výjimku. */
export async function saveLessonCompletion(lessonId: string | null | undefined): Promise<LessonCompletionResult> {
  if (!lessonId) return { status: "error", retryable: false, message: "Lekci se nepodařilo rozpoznat. Načti stránku znovu." };
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return { status: "error", retryable: false, message: "Nejsi přihlášený. Přihlas se a zkus to znovu." };
    const { error } = await supabase.from("student_lesson_completions").insert({ lesson_id: lessonId, user_id: userId });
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
