import { describe, it, expect } from "vitest";
import { toLessonPresentationItems, pickGeneratedRow, withLessonRef } from "@/lib/lesson-presentations";

const me = "u1";
const L = "lesson-1";
const row = (o: any) => ({ teacher_id: me, lesson_id: null, source_lesson_id: L, slides: [], created_at: null, updated_at: null, title: "T", ...o });

describe("lesson presentations", () => {
  it("lists all linked presentations, newest first, with kind", () => {
    const items = toLessonPresentationItems([
      row({ id: "a", slides: [{ presentationSource: "lesson" }], updated_at: "2026-01-01" }),
      row({ id: "b", slides: [{}, {}], updated_at: "2026-02-01" }),
      row({ id: "c", lesson_id: L, source_lesson_id: null, updated_at: "2025-01-01" }),
    ], L, me);
    expect(items.map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(items[0]).toMatchObject({ kind: "generated", slideCount: 2 });
  });
  it("never shows foreign or unrelated presentations", () => {
    const items = toLessonPresentationItems([
      row({ id: "x", teacher_id: "other" }),
      row({ id: "y", source_lesson_id: "lesson-2" }),
    ], L, me);
    expect(items).toEqual([]);
  });
  it("a newly linked copy appears in the list", () => {
    const copy = row({ id: "new", source_lesson_id: null, slides: withLessonRef([{}], L, "Skopové", "global") });
    const items = toLessonPresentationItems([copy], L, me);
    expect(items.map((i) => i.id)).toEqual(["new"]);
    expect(items[0].kind).toBe("custom");
    // kopie zůstává editovatelná: sloupce vazby prázdné
    expect(copy.source_lesson_id).toBeNull();
    expect(copy.lesson_id).toBeNull();
  });
  it("launch updates the generated row, not the edited copy", () => {
    const rows = [row({ id: "copy", slides: [{}] }), row({ id: "gen", slides: [{ presentationSource: "lesson" }] })];
    expect(pickGeneratedRow(rows)?.id).toBe("gen");
    expect(pickGeneratedRow([])).toBeNull();
  });
});
