/**
 * Lekce tématu pocházejí ze dvou zdrojů (textbook_lessons přes topic_id a
 * teacher_textbook_lessons přes lesson_placements). Pořadí z přetažení je
 * uložené v `sort_order` každé lekce, proto se sloučený seznam musí seřadit
 * podle něj – jinak by globální lekce byly vždy první a umístěné lekce
 * v náhodném pořadí z dotazu. Stejné `sort_order` drží původní pořadí.
 */
export function sortTopicLessons<T extends { sort_order?: number | null }>(lessons: T[]): T[] {
  return lessons
    .map((lesson, index) => ({ lesson, index }))
    .sort((a, b) => (a.lesson.sort_order ?? 0) - (b.lesson.sort_order ?? 0) || a.index - b.index)
    .map((x) => x.lesson);
}

/** Další volné pořadí na konci tématu (max + 1, prázdné téma = 0). */
export function nextTopicSortOrder(orders: Array<number | null | undefined>): number {
  const nums = orders.filter((n): n is number => typeof n === "number");
  return nums.length ? Math.max(...nums) + 1 : 0;
}
