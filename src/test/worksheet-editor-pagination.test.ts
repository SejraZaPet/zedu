import { describe, expect, it } from "vitest";
import type { WorksheetItem } from "@/lib/worksheet-spec";
import { paginateWorksheetEditorItems } from "@/lib/worksheet-editor-pagination";

const item = (id: string) => ({ id } as WorksheetItem);

describe("paginateWorksheetEditorItems", () => {
  it("keeps item order and uses the smaller first page", () => {
    const items = [item("a"), item("b"), item("c")];
    const pages = paginateWorksheetEditorItems(items, { a: 300, b: 300, c: 300 }, {
      firstPageCapacity: 500,
      pageCapacity: 700,
      gap: 20,
    });
    expect(pages.map((page) => page.items.map((entry) => entry.id))).toEqual([["a"], ["b", "c"]]);
  });

  it("places an oversized item on its own page", () => {
    const pages = paginateWorksheetEditorItems([item("a"), item("b")], { a: 900, b: 100 }, {
      firstPageCapacity: 700,
      pageCapacity: 700,
      gap: 20,
    });
    expect(pages[0].items.map((entry) => entry.id)).toEqual(["a"]);
    expect(pages[0].hasOversizedItem).toBe(true);
    expect(pages[1].items.map((entry) => entry.id)).toEqual(["b"]);
  });
});
const typed = (id: string, type: string, extra: Partial<WorksheetItem> = {}) => ({ id, type, ...extra } as WorksheetItem);
const opts = { firstPageCapacity: 700, pageCapacity: 700, gap: 0 };
const ids = (pages: ReturnType<typeof paginateWorksheetEditorItems>) => pages.map((p) => p.items.map((i) => i.id));

describe("print layout rules", () => {
  it("never leaves a section header alone at the end of a page", () => {
    const pages = paginateWorksheetEditorItems(
      [typed("a", "open_answer"), typed("h", "section_header"), typed("l", "write_lines")],
      { a: 600, h: 40, l: 200 }, opts);
    expect(ids(pages)).toEqual([["a"], ["h", "l"]]);
  });

  it("page break starts the next block on a new page", () => {
    const pages = paginateWorksheetEditorItems(
      [typed("a", "mcq"), typed("pb", "page_break"), typed("b", "mcq")], { a: 100, pb: 1, b: 100 }, opts);
    expect(ids(pages)).toEqual([["a"], ["pb", "b"]]);
  });

  it("startOnNewPage moves the block to a new page", () => {
    const pages = paginateWorksheetEditorItems(
      [typed("a", "mcq"), typed("b", "mcq", { startOnNewPage: true })], { a: 100, b: 100 }, opts);
    expect(ids(pages)).toEqual([["a"], ["b"]]);
  });

  it("the last page is never only a trailing page break", () => {
    const pages = paginateWorksheetEditorItems(
      [typed("a", "mcq"), typed("pb", "page_break")], { a: 100, pb: 1 }, opts);
    expect(pages).toHaveLength(1);
  });

  it("old worksheets without new flags paginate as before", () => {
    const pages = paginateWorksheetEditorItems(
      [typed("a", "mcq"), typed("b", "mcq")], { a: 300, b: 300 }, opts);
    expect(ids(pages)).toEqual([["a", "b"]]);
  });
});
