import { describe, it, expect } from "vitest";
import {
  buildUserContent, classifyAttachment, hasGradableContent, normalizePointSuggestions,
  sanitizeAttachmentRefs, sanitizePointItems, SYSTEM_PROMPT, MAX_FILES, MAX_FILE_BYTES, MAX_TOTAL_BYTES,
} from "../../supabase/functions/suggest-grading-feedback/prompt";
import { attachmentUnreadableReason } from "../../supabase/functions/_shared/attachment-reasons";
import { portfolioAttachmentRefs } from "@/lib/portfolio";

describe("suggest-grading-feedback attachments", () => {
  it("client passes item files and legacy attachment as paths", () => {
    const refs = portfolioAttachmentRefs({
      attachment_url: "u/old.png",
      files: [{ id: "1", portfolio_item_id: "i", file_name: "instagram.pdf", file_url: "u/a.pdf", file_type: "application/pdf", sort_order: 0, created_at: "" }],
    });
    expect(refs).toEqual([
      { path: "u/a.pdf", name: "instagram.pdf", type: "application/pdf" },
      { path: "u/old.png", name: "old.png", type: "" },
    ]);
  });

  it("keeps the existing 5 files, 8 MB each and 15 MB total limits", () => {
    expect(MAX_FILES).toBe(5);
    expect(MAX_FILE_BYTES).toBe(8 * 1024 * 1024);
    expect(MAX_TOTAL_BYTES).toBe(15 * 1024 * 1024);
    expect(attachmentUnreadableReason("velky.xlsx", "too_large")).toContain("8 MB");
    expect(attachmentUnreadableReason("dalsi.xlsx", "total_too_large")).toContain("15 MB");
  });

  it("rejects unsafe paths and caps at 5 files", () => {
    const raw = [{ path: "../x" }, { path: "https://evil" }, { path: "/abs" },
      ...Array.from({ length: 8 }, (_, i) => ({ path: `u/f${i}.pdf` }))];
    const out = sanitizeAttachmentRefs(raw);
    expect(out).toHaveLength(MAX_FILES);
    expect(out[0].path).toBe("u/f0.pdf");
  });

  it("classifies PDF, images and Office documents; HEIC stays unsupported", () => {
    expect(classifyAttachment("a.PDF").kind).toBe("pdf");
    expect(classifyAttachment("a.jpg").kind).toBe("image");
    expect(classifyAttachment("a.docx").kind).toBe("docx");
    expect(classifyAttachment("a.xlsx").kind).toBe("spreadsheet");
    expect(classifyAttachment("a.xls").kind).toBe("spreadsheet");
    expect(classifyAttachment("a.pptx").kind).toBe("pptx");
    expect(classifyAttachment("a.heic", "image/heic").kind).toBe("unsupported");
  });

  it("PDF attachment is sent as multimodal part and listed, so AI never sees 'no output'", () => {
    const parts = buildUserContent({
      question: "Příspěvek na Instagramu", answerText: "Posílám návrh.",
      attachments: [{ name: "post.pdf", status: "ok", dataUrl: "data:application/pdf;base64,AAA" }],
    });
    expect(parts.some((p) => p.type === "image_url" && p.image_url.url.startsWith("data:application/pdf"))).toBe(true);
    expect((parts[0] as any).text).toContain("Přílohy odevzdané žákem (1)");
    expect(SYSTEM_PROMPT).toContain("NIKDY netvrď, že výstup chybí");
  });

  it("unreadable attachment includes its reason and is explicitly excluded from grading", () => {
    const parts = buildUserContent({
      question: "Q", answerText: "", attachments: [{ name: "x.pages", status: "unreadable", reason: "Nepodporovaný formát .pages" }],
    });
    expect((parts[0] as any).text).toContain("nepřečtena (Nepodporovaný formát .pages); tuto přílohu nehodnoť");
    expect(parts.some((p) => p.type === "image_url")).toBe(false);
    expect(SYSTEM_PROMPT).toContain("Nepředstírej znalost jejího obsahu");
  });

  it("spreadsheet text stays text and the prompt requires formulas, not charts or formatting", () => {
    const parts = buildUserContent({
      question: "Tabulka", answerText: "", attachments: [{ name: "prace.xlsx", status: "ok", text: "List: Výpočet\nA1: =1+1 → 2" }],
    });
    expect(parts.some((p) => p.type === "text" && p.text.includes("A1: =1+1 → 2"))).toBe(true);
    expect(parts.some((p) => p.type === "image_url")).toBe(false);
    expect(SYSTEM_PROMPT).toContain("hodnoť i použité vzorce");
    expect(SYSTEM_PROMPT).toContain("Nevidíš grafy ani formátování buněk");
  });

  it("nothing to grade without text and attachments", () => {
    expect(hasGradableContent("  ", [])).toBe(false);
    expect(hasGradableContent("", [{}])).toBe(true);
  });

  it("validates point items and clamps suggestions to each item maximum", () => {
    const items = sanitizePointItems([
      { id: "q1", prompt: "Vysvětli", answer: "Odpověď", max: 2, rubric: "2 b za vysvětlení" },
      { id: "q2", prompt: "Uveď příklad", answer: "", max: 3 },
      { id: "bad", prompt: "Neplatné", answer: "", max: -1 },
    ]);
    expect(items).toHaveLength(2);
    const suggestions = normalizePointSuggestions({ items: [
      { id: "q1", points: 99, reason: "Nad maximum se body nedostanou." },
      { id: "q2", points: -2, reason: "Prázdná odpověď." },
      { id: "foreign", points: 3, reason: "Cizí položka se ignoruje." },
    ] }, items);
    expect(suggestions).toEqual([
      { id: "q1", points: 2, reason: "Nad maximum se body nedostanou." },
      { id: "q2", points: 0, reason: "Prázdná odpověď." },
    ]);
  });

  it("rounds suggested points to half points", () => {
    const [item] = sanitizePointItems([{ id: "q", prompt: "P", answer: "A", max: 4 }]);
    expect(normalizePointSuggestions({ items: [{ id: "q", points: 2.26, reason: "Částečně." }] }, [item]))
      .toEqual([{ id: "q", points: 2.5, reason: "Částečně." }]);
  });
});
