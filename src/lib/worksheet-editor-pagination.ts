import type { WorksheetItem } from "@/lib/worksheet-spec";

export interface WorksheetEditorPage {
  items: WorksheetItem[];
  hasOversizedItem: boolean;
}

interface PaginationOptions {
  firstPageCapacity: number;
  pageCapacity: number;
  gap: number;
  fallbackItemHeight?: number;
}

export function paginateWorksheetEditorItems(
  items: WorksheetItem[],
  heights: Readonly<Record<string, number>>,
  options: PaginationOptions,
): WorksheetEditorPage[] {
  const fallback = options.fallbackItemHeight ?? 160;
  const pages: WorksheetEditorPage[] = [];
  let current: WorksheetItem[] = [];
  let used = 0;
  let capacity = options.firstPageCapacity;

  const flush = () => {
    if (current.length === 0) return;
    pages.push({
      items: current,
      hasOversizedItem: current.filter((it) => it.type !== "section_header").length === 1 && current.reduce((sum, it) => sum + (heights[it.id] ?? fallback), 0) > capacity,
    });
    current = [];
    used = 0;
    capacity = options.pageCapacity;
  };

  // Stejná pravidla jako tisk (worksheet-pdf-export): nadpis s následujícím
  // blokem, zalomení stránky a „Začít na nové straně“.
  const groups: WorksheetItem[][] = [];
  let pending: WorksheetItem[] = [];
  for (const item of items) {
    pending.push(item);
    if (item.type !== "section_header") { groups.push(pending); pending = []; }
  }
  if (pending.length) groups.push(pending);

  for (const group of groups) {
    const first = group[0];
    if ((first.type === "page_break" || first.startOnNewPage) && current.length > 0) flush();
    const groupHeight = group.reduce((sum, it, i) => sum + (i > 0 ? options.gap : 0) + Math.max(1, heights[it.id] ?? fallback), 0);
    const nextHeight = used + (current.length > 0 ? options.gap : 0) + groupHeight;
    if (current.length > 0 && nextHeight > capacity) flush();
    for (const it of group) {
      current.push(it);
      used += (current.length > 1 ? options.gap : 0) + Math.max(1, heights[it.id] ?? fallback);
    }
    if (current.length === group.length && used > capacity) flush();
  }

  // Stránka jen se zalomením na konci není obsah.
  if (current.length > 0 && current.every((it) => it.type === "page_break") && pages.length > 0) {
    pages[pages.length - 1].items.push(...current);
    current = [];
  }
  flush();
  return pages.length > 0 ? pages : [{ items: [], hasOversizedItem: false }];
}