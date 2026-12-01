import { describe, it, expect } from "vitest";
import { sortTopicLessons, nextTopicSortOrder } from "@/lib/topic-lesson-order";
import { buildOwnLessonRows } from "@/lib/own-textbook-lessons";

describe("pořadí lekcí v tématu", () => {
  it("sloučené zdroje se řadí podle uloženého pořadí (Tynin případ)", () => {
    // globální lekce je v seznamu první, umístěné lekce v náhodném pořadí z dotazu
    const merged = [
      { title: "Hovězí", sort_order: 3 },
      { title: "Koňské", sort_order: 7 },
      { title: "Vady", sort_order: 1 },
      { title: "Skopové", sort_order: 6 },
      { title: "Zrání", sort_order: 2 },
      { title: "Maso a masné výrobky", sort_order: 0 },
      { title: "Telecí", sort_order: 4 },
      { title: "Vepřové", sort_order: 5 },
    ];
    expect(sortTopicLessons(merged).map((l) => l.title)).toEqual([
      "Maso a masné výrobky", "Vady", "Zrání", "Hovězí", "Telecí", "Vepřové", "Skopové", "Koňské",
    ]);
  });
  it("stejné sort_order se řadí stabilně a opakované načtení pořadí nemění", () => {
    const list = [{ id: "a", sort_order: 0 }, { id: "b", sort_order: 0 }, { id: "c", sort_order: 0 }];
    const once = sortTopicLessons(list);
    expect(once.map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(sortTopicLessons(once)).toEqual(once);
  });
  it("import přidá lekci na konec tématu bez změny ostatních", () => {
    const start = nextTopicSortOrder([6, 3]);
    expect(start).toBe(7);
    expect(buildOwnLessonRows({ textbookId: "t", subjectSlug: "s", topicId: "x", grade: 2 }, [{ title: "Koňské", blocks: [] }], start)[0].sort_order).toBe(7);
    expect(nextTopicSortOrder([])).toBe(0);
  });
});
