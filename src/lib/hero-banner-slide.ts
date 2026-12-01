/**
 * Úvodní slide prezentace z lekce nese banner lekce (`heroImage`). Takový
 * slide (nebo jakýkoli slide s obrázkem a bez textových bloků) se vykreslí
 * s bannerem přes celou šířku pod nadpisem místo poloviny dvousloupce.
 * Rozhoduje se při vykreslení, takže platí i pro už uložené prezentace.
 */
export function isHeroBannerSlide(slide: any, blockCount: number): boolean {
  if (!slide?.heroImage) return false;
  if (blockCount === 0) return true;
  return slide.type === "intro" && slide.presentationSource === "lesson";
}
