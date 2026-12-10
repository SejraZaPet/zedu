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
  const byId = new Map(items.map((item) => [item.id, item]));
  const pages = printLayout.pages.map((page) => ({
    items: page.itemIds.map((id) => byId.get(id)).filter((item): item is WorksheetItem => !!item),
    hasOversizedItem: page.hasOversizedItem,
  }));
  return pages.length > 0 ? pages : [{ items: [], hasOversizedItem: false }];
}
