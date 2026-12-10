import { describe, expect, it } from "vitest";
import type { WorksheetItem } from "@/lib/worksheet-spec";
import type { WorksheetPrintPaginationResult } from "@/lib/worksheet-print-pagination";
import { worksheetEditorPagesFromPrint } from "@/lib/worksheet-editor-pagination";

const item = (id: string, type = "mcq") => ({ id, type } as WorksheetItem);
const ids = (pages: ReturnType<typeof worksheetEditorPagesFromPrint>) => pages.map((page) => page.items.map((entry) => entry.id));

describe("editor používá výsledek tiskového měření", () => {
  it("reálnému rozložení Výživy odpovídá stejný počet i rozdělení bloků", () => {
    const printLayout: WorksheetPrintPaginationResult = {
      itemHeightsMm: {},
      pages: [
        { itemIds: ["charakteristika", "charakteristika-lines", "ziviny", "ziviny-table"], hasOversizedItem: false, usedMm: 182.2 },
        { itemIds: ["nezbytne", "nezbytne-table", "pyramida", "pyramida-box"], hasOversizedItem: false, usedMm: 209.7 },
        { itemIds: ["zasady", "zasady-lines", "nespravna", "nespravna-lines"], hasOversizedItem: false, usedMm: 110 },
        { itemIds: ["hydratace", "hydratace-lines"], hasOversizedItem: false, usedMm: 45 },
      ],
    };
    const items = printLayout.pages.flatMap((page) => page.itemIds).map((id) => item(id));
    const editorPages = worksheetEditorPagesFromPrint(items, printLayout);
    expect(editorPages).toHaveLength(printLayout.pages.length);
    expect(ids(editorPages)).toEqual(printLayout.pages.map((page) => page.itemIds));
  });

  it("syntetických šest nadpisů a řádků má v editoru stejné strany jako v tisku", () => {
    const printLayout: WorksheetPrintPaginationResult = {
      itemHeightsMm: {},
      pages: [
        { itemIds: ["h1", "l1", "h2", "l2"], hasOversizedItem: false, usedMm: 250 },
        { itemIds: ["h3", "l3", "h4", "l4"], hasOversizedItem: false, usedMm: 250 },
        { itemIds: ["h5", "l5", "h6", "l6"], hasOversizedItem: false, usedMm: 250 },
      ],
    };
    const items = printLayout.pages.flatMap((page) => page.itemIds).map((id, index) => item(id, index % 2 ? "write_lines" : "section_header"));
    const editorPages = worksheetEditorPagesFromPrint(items, printLayout);
    expect(editorPages).toHaveLength(3);
    expect(ids(editorPages)).toEqual(printLayout.pages.map((page) => page.itemIds));
  });

  it("před dokončením měření neodhaduje a starý list nechá na jedné straně", () => {
    const legacyItems = [item("a"), item("b")];
    expect(ids(worksheetEditorPagesFromPrint(legacyItems, null))).toEqual([["a", "b"]]);
  });

  it("zachová upozornění na blok delší než strana", () => {
    const printLayout: WorksheetPrintPaginationResult = {
      itemHeightsMm: { a: 300 },
      pages: [{ itemIds: ["a"], hasOversizedItem: true, usedMm: 300 }],
    };
    expect(worksheetEditorPagesFromPrint([item("a")], printLayout)[0].hasOversizedItem).toBe(true);
  });
});
