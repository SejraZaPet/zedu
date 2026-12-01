import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: async () => ({ data: { user: null } }) }, from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }) }) }), storage: { from: () => ({}) } } }));
import SlideCanvasModule, * as M from "@/components/admin/SlideCanvas";

const SlideCanvas: any = (M as any).SlideCanvas ?? SlideCanvasModule;
const img = (frame?: any) => ({ id: "img-1", type: "image", props: { url: "https://x/y.png" }, ...(frame ? { frame } : {}) });
const slide = (b: any) => ({ slideId: "s1", type: "content", layout: "full", projector: { headline: "Nadpis" }, blocks: [b] });

function setup(block: any) {
  const onDeleteBlock = vi.fn();
  const onSelectBlock = vi.fn();
  render(<MemoryRouter><SlideCanvas slide={slide(block)} editable selectedBlockId="img-1" selectedBlockIds={["img-1"]} onDeleteBlock={onDeleteBlock} onSelectBlock={onSelectBlock} onChangeBlock={vi.fn()} onMoveBlock={vi.fn()} /></MemoryRouter>);
  return { onDeleteBlock, onSelectBlock };
}

describe("koš u prvku slidu na dotyku", () => {
  it("prvek v toku: klepnutí na koš smaže a nevybere prvek (neotevře editor)", () => {
    const { onDeleteBlock, onSelectBlock } = setup(img());
    const btn = screen.getAllByRole("button", { name: "Smazat blok" })[0];
    fireEvent.pointerDown(btn, { pointerType: "touch", button: 0 });
    fireEvent.click(btn);
    expect(onDeleteBlock).toHaveBeenCalledWith("img-1");
    expect(onSelectBlock).not.toHaveBeenCalled();
  });
  it("volně umístěný prvek: koš smaže a nevybere prvek", () => {
    const { onDeleteBlock, onSelectBlock } = setup(img({ x: 10, y: 10, w: 40, h: 40 }));
    const btn = screen.getAllByRole("button", { name: "Smazat blok" })[0];
    fireEvent.pointerDown(btn, { pointerType: "touch", button: 0 });
    fireEvent.click(btn);
    expect(onDeleteBlock).toHaveBeenCalledWith("img-1");
    expect(onSelectBlock).not.toHaveBeenCalled();
  });
  it("klepnutí na samotný obrázek prvek vybere (otevře editor)", () => {
    const { onSelectBlock } = setup(img());
    fireEvent.pointerDown(document.querySelector('[data-slide-block-id="img-1"] img')!, { pointerType: "touch", button: 0 });
    expect(onSelectBlock).toHaveBeenCalled();
  });
});
