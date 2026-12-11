import type { WorksheetItem } from "@/lib/worksheet-spec";
import type { WorksheetPrintPaginationResult } from "@/lib/worksheet-print-pagination";

export interface WorksheetEditorPage {
  items: WorksheetItem[];
  hasOversizedItem: boolean;
}

/**
 * Převede výsledek skutečného tiskového měření na bloky živého editoru.
 * Samo nic neodhaduje a nemění pořadí ani obsah WorksheetItem.
 */
export function worksheetEditorPagesFromPrint(
  items: WorksheetItem[],
  printLayout: WorksheetPrintPaginationResult | null,
): WorksheetEditorPage[] {
  if (!printLayout) return [{ items, hasOversizedItem: false }];
  const pageById = new Map(printLayout.pages.flatMap((page, pageIndex) => page.itemIds.map((id) => [id, pageIndex] as const)));
  const pages = printLayout.pages.map((page) => ({
    items: [] as WorksheetItem[],
    hasOversizedItem: page.hasOversizedItem,
  }));
  // Keep inserted/reordered items visible during the background measurement.
  // This is only the last-known layout, never a height estimate.
  let pageIndex = 0;
  for (const item of items) {
    pageIndex = pageById.get(item.id) ?? pageIndex;
    pages[pageIndex]?.items.push(item);
  }
  return pages.length > 0 ? pages : [{ items: [], hasOversizedItem: false }];
}
