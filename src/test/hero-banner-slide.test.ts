import { describe, it, expect } from "vitest";
import { isHeroBannerSlide } from "@/lib/hero-banner-slide";

describe("isHeroBannerSlide", () => {
  it("úvodní slide z lekce s bannerem = plná šířka", () => {
    expect(isHeroBannerSlide({ type: "intro", presentationSource: "lesson", heroImage: "x", layout: "img-left" }, 0)).toBe(true);
    expect(isHeroBannerSlide({ type: "intro", presentationSource: "lesson", heroImage: "x" }, 2)).toBe(true);
  });
  it("slide s obrázkem bez textu = plná šířka", () => {
    expect(isHeroBannerSlide({ type: "explain", heroImage: "x" }, 0)).toBe(true);
  });
  it("běžný slide s obrázkem a textem zůstává ve dvou sloupcích", () => {
    expect(isHeroBannerSlide({ type: "explain", heroImage: "x" }, 1)).toBe(false);
  });
  it("bez obrázku nic nemění", () => {
    expect(isHeroBannerSlide({ type: "intro", presentationSource: "lesson" }, 0)).toBe(false);
  });
});
