import { describe, it, expect } from "vitest";
import { mergeSlideBlocks } from "@/lib/presentation-merge";
import { isHeroBannerSlide } from "@/lib/hero-banner-slide";

const fresh = [{ id: "src-1", type: "paragraph", props: { text: "z lekce" } }];

describe("vložený obrázek v propojené prezentaci", () => {
  it("obrázek označený jako učitelův se po sloučení s lekcí zachová", () => {
    const saved = [...fresh, { id: "img-1", type: "image", props: { url: "u" }, editedByTeacher: true }];
    const merged = mergeSlideBlocks(fresh, saved, { preserveStructure: true });
    expect(merged.map((b: any) => b.id)).toEqual(["src-1", "img-1"]);
  });
  it("neoznačený obrázek bez změny struktury by se ztratil (původní chyba)", () => {
    const saved = [...fresh, { id: "img-1", type: "image", props: { url: "u" } }];
    expect(mergeSlideBlocks(fresh, saved).map((b: any) => b.id)).toEqual(["src-1"]);
  });
});

describe("banner lekce", () => {
  it("kopie bez presentationSource s bannerem a bez bloků se vykreslí jako banner", () => {
    expect(isHeroBannerSlide({ type: "intro", heroImage: "x", layout: "img-left" }, 0)).toBe(true);
  });
});
