import { useEffect, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StableWorksheetCanvas } from "@/components/worksheet/StableWorksheetCanvas";
import { worksheetEditorPagesFromPrint } from "@/lib/worksheet-editor-pagination";
import type { WorksheetItem } from "@/lib/worksheet-spec";
import type { WorksheetPrintPaginationResult } from "@/lib/worksheet-print-pagination";

const item = (id: string) => ({ id, type: "section_header", prompt: id } as WorksheetItem);
const layout = (ids: string[][]): WorksheetPrintPaginationResult => ({
  itemHeightsMm: {}, pages: ids.map((itemIds) => ({ itemIds, usedMm: 200, hasOversizedItem: false })),
});

function EditingBlock({ item, mounted, unmounted }: { item: WorksheetItem; mounted: () => void; unmounted: () => void }) {
  const [value, setValue] = useState(item.prompt);
  const [open, setOpen] = useState(false);
  useEffect(() => { mounted(); return unmounted; }, [mounted, unmounted]);
  return <div data-testid={`block-${item.id}`}>
    <textarea aria-label={item.id} value={value} onFocus={() => setOpen(true)} onChange={(e) => setValue(e.target.value)} />
    {open && <div role="dialog" aria-label={`Úpravy ${item.id}`}>Otevřeno</div>}
  </div>;
}

describe("kurzor v živém plátně pracovního listu", () => {
  it.each(["b", "c"])("psaní po znacích na straně 2+ (%s) zachová uzel, fokus, výběr i panel při přestránkování", (id) => {
    const items = [item("a"), item("b"), item("c")];
    const mounted = vi.fn();
    const unmounted = vi.fn();
    const canvas = (measured: WorksheetPrintPaginationResult) => <StableWorksheetCanvas
      pages={worksheetEditorPagesFromPrint(items, measured)}
      renderHeader={() => <h1>Starší list</h1>} renderEmpty={() => null}
      renderItem={(entry) => <EditingBlock item={entry} mounted={mounted} unmounted={unmounted} />} />;
    const original = layout([["a"], ["b"], ["c"]]);
    const { rerender } = render(canvas(original));
    const input = screen.getByRole("textbox", { name: id }) as HTMLTextAreaElement;
    const block = screen.getByTestId(`block-${id}`);
    act(() => input.focus());
    let text = id;
    for (const character of " nový text") {
      text += character;
      fireEvent.change(input, { target: { value: text } });
      input.setSelectionRange(text.length - 1, text.length);
      rerender(canvas(original));
      expect(document.activeElement).toBe(input);
      expect(screen.getByTestId(`block-${id}`)).toBe(block);
      expect(screen.getByRole("dialog", { name: `Úpravy ${id}` })).toBeVisible();
    }
    rerender(canvas(layout([["a", "b", "c"]])));
    expect(screen.getByRole("textbox", { name: id })).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(text.length - 1);
    expect(input.selectionEnd).toBe(text.length);
    expect(screen.getByRole("dialog", { name: `Úpravy ${id}` })).toBeVisible();
    expect(mounted).toHaveBeenCalledTimes(3);
    expect(unmounted).not.toHaveBeenCalled();
    rerender(canvas(original));
    expect(document.activeElement).toBe(input);
    expect(screen.getByTestId(`block-${id}`)).toBe(block);
    expect(unmounted).not.toHaveBeenCalled();
  });

  it("nový blok během měření nevypadne ze staršího listu a zachová pořadí", () => {
    const measured = layout([["a"], ["b"]]);
    const pages = worksheetEditorPagesFromPrint([item("a"), item("new"), item("b")], measured);
    expect(pages.map((page) => page.items.map((entry) => entry.id))).toEqual([["a", "new"], ["b"]]);
  });
});