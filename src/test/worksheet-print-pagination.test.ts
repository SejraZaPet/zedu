import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { paginateWorksheetPrintDocument } from "@/lib/worksheet-print-pagination";

type Block = { id: string; height: number; keepNext?: boolean; newPage?: boolean; type?: string };

function worksheet(blocks: Block[]) {
  document.body.innerHTML = `<div class="ws-page"><div class="ws-content"><div class="ws-items">${blocks.map((block) => `<div class="ws-block" data-ws-id="${block.id}" data-ws-type="${block.type ?? "mcq"}" data-height="${block.height}" ${block.keepNext ? "data-ws-keep-next" : ""} ${block.newPage ? "data-ws-new-page" : ""}></div>`).join("")}</div></div></div>`;
}

function blockTop(element: HTMLElement): number {
  const list = element.parentElement;
  if (!list?.classList.contains("ws-items")) return 0;
  let top = 0;
  for (const sibling of Array.from(list.children) as HTMLElement[]) {
    if (sibling === element) break;
    top += Number(sibling.getAttribute("data-height") ?? 0);
  }
  return top;
}

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get(this: HTMLElement) { return this.classList.contains("ws-content") ? 1000 : 0; },
  });
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      const top = blockTop(this);
      const height = Number(this.getAttribute("data-height") ?? 0);
      return { top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) };
    },
  });
});

afterEach(() => {
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).getBoundingClientRect;
  document.body.innerHTML = "";
});

const ids = (result: ReturnType<typeof paginateWorksheetPrintDocument>) => result.pages.map((page) => page.itemIds);

describe("sdílený tiskový pagination algoritmus", () => {
  it("drží nadpis jen s prvním blokem, další blok do celku nepřidá", () => {
    worksheet([
      { id: "a", height: 740 },
      { id: "h", height: 40, keepNext: true, type: "section_header" },
      { id: "lines", height: 200, type: "write_lines" },
      { id: "next", height: 100 },
    ]);
    const result = paginateWorksheetPrintDocument(document);
    expect(ids(result)).toEqual([["a", "h", "lines"], ["next"]]);
    expect(result.itemHeightsMm.lines).toBeCloseTo(200 / (96 / 25.4));
  });

  it("použije tiskovou plochu s rezervou 3 mm a označí přetečení", () => {
    worksheet([{ id: "a", height: 950 }, { id: "b", height: 100 }]);
    const result = paginateWorksheetPrintDocument(document);
    expect(ids(result)).toEqual([["a"], ["b"]]);
    expect(result.pages[0].hasOversizedItem).toBe(false);
  });

  it("zachová zalomení stránky a začátek na nové straně", () => {
    worksheet([
      { id: "a", height: 100 },
      { id: "break", height: 0, newPage: true, type: "page_break" },
      { id: "b", height: 100 },
      { id: "c", height: 100, newPage: true },
    ]);
    expect(ids(paginateWorksheetPrintDocument(document))).toEqual([["a"], ["break", "b"], ["c"]]);
  });

  it("staré bloky bez příznaků ponechá za sebou a nevytvoří prázdnou stranu", () => {
    worksheet([{ id: "a", height: 100 }, { id: "b", height: 100 }, { id: "break", height: 0, newPage: true, type: "page_break" }]);
    expect(ids(paginateWorksheetPrintDocument(document))).toEqual([["a", "b", "break"]]);
  });
});
