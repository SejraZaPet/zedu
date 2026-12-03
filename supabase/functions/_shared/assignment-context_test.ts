import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { classifyMaterial, isUuid, loadMaterialFiles, parseMaterialRefs, selectMaterialFiles } from "./assignment-context.ts";
import { assignmentContextSnippets, buildTutorSystemPrompt, MAX_TUTOR_SNIPPET_CHARS } from "../ask-zedai-tutor/tutor.ts";
import { gunzipSync, strToU8, zipSync } from "https://esm.sh/fflate@0.8.2";

Deno.test("materiály: jen bezpečné cesty a odkazy", () => {
  const refs = parseMaterialRefs([
    { kind: "file", title: "a.pdf", path: "t/a.pdf" },
    { kind: "file", title: "x", path: "../etc" },
    { kind: "file", title: "y", path: "https://evil" },
    { kind: "link", title: "web", url: "https://example.org" },
    { kind: "library", title: "z" },
  ]);
  assertEquals(refs.map((r) => r.title), ["a.pdf", "web"]);
});

Deno.test("tutor bere nejvýše 2 textové soubory, obrázky ani video ne", () => {
  const refs = parseMaterialRefs([
    { kind: "file", title: "foto.jpg", path: "t/foto.jpg" },
    { kind: "file", title: "video.mp4", path: "t/v.mp4" },
    { kind: "file", title: "1.pdf", path: "t/1.pdf" },
    { kind: "file", title: "2.txt", path: "t/2.txt" },
    { kind: "file", title: "3.docx", path: "t/3.docx" },
  ]);
  assertEquals(selectMaterialFiles(refs, 2, true).map((r) => r.title), ["1.pdf", "2.txt"]);
  assertEquals(selectMaterialFiles(refs, 5, false).map((r) => r.title), ["foto.jpg", "1.pdf", "2.txt", "3.docx"]);
  assertEquals(classifyMaterial("v.mp4").kind, "unsupported");
});

Deno.test("isUuid", () => {
  assert(isUuid("11111111-1111-4111-8111-111111111111"));
  assert(!isUuid("x"));
});

Deno.test("audio/video se ani nestáhne a MIME má přednost před PDF", async () => {
  let downloads = 0;
  const db = { from: () => null, storage: { from: () => ({ download: async () => { downloads++; return { data: null, error: null }; } }) } };
  const refs = ["mp3", "mp4", "m4a", "wav", "mov", "webm"].map((ext) => ({ title: "[TEST]", kind: "file" as const, path: `owner/[TEST].${ext}` }));
  assertEquals(selectMaterialFiles(refs, 5, false), []);
  const loaded = await loadMaterialFiles(db, refs, { pdfAs: "file", textOnly: false });
  assertEquals(downloads, 0);
  assertEquals(loaded.materials, []);
  assertEquals(classifyMaterial("[TEST].pdf", "audio/mpeg").kind, "unsupported");
});

Deno.test("úryvky úkolu: max 5×800, záložně začátek dokumentu", () => {
  const docs = Array.from({ length: 7 }, (_, i) => ({ title: `L${i}`, kind: "Lekce k úkolu", text: "slovo ".repeat(400) }));
  const fallback = assignmentContextSnippets(docs, "nic");
  assertEquals(fallback.length, 5);
  assert(fallback.every((s) => s.text.length <= MAX_TUTOR_SNIPPET_CHARS));
  const hit = assignmentContextSnippets([{ title: "Archivace", kind: "Lekce k úkolu", text: "Skartace dokumentů" }, { title: "Jiné", kind: "x", text: "nic" }], "skartace");
  assertEquals(hit.map((s) => s.title), ["Archivace"]);
});

Deno.test("učitelské XLSX a PPTX materiály se čtou jako text, ne jako obrázek", async () => {
  assertEquals(classifyMaterial("prace.xlsx").kind, "spreadsheet");
  assertEquals(classifyMaterial("prace.xls").kind, "spreadsheet");
  assertEquals(classifyMaterial("prezentace.pptx").kind, "pptx");
  const xlsx = zipSync({
    "xl/workbook.xml": strToU8('<workbook xmlns:r="r"><sheets><sheet name="Výpočet" r:id="r1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>'),
    "xl/worksheets/sheet1.xml": strToU8('<worksheet><sheetData><row><c r="A1"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>'),
  });
  const pptx = zipSync({
    "ppt/slides/slide1.xml": strToU8('<p:sld xmlns:a="a"><a:p><a:r><a:t>Podklad pro žáky</a:t></a:r></a:p></p:sld>'),
  });
  const payloads: Record<string, Uint8Array> = { "t/a.xlsx": xlsx, "t/b.pptx": pptx };
  const db = { from: () => null, storage: { from: () => ({ download: async (path: string) => ({ data: new Blob([payloads[path] as any]), error: null }) }) } };
  const refs = [
    { title: "a.xlsx", kind: "file" as const, path: "t/a.xlsx" },
    { title: "b.pptx", kind: "file" as const, path: "t/b.pptx" },
  ];
  const loaded = await loadMaterialFiles(db, refs, { pdfAs: "file", textOnly: false });
  assertEquals(loaded.materials[0].text, "List: Výpočet\nA1: =1+1 → 2");
  assertEquals(loaded.materials[1].text, "Slide 1\nPodklad pro žáky");
  assertEquals(loaded.materials.some((item) => item.dataUrl), false);
});

Deno.test("starý binární XLS přečte pinovaný SheetJS včetně vzorce v Deno", async () => {
  // Skutečný BIFF8 soubor vytvořený xlwt; gzip šetří test, neobsahuje žádná osobní data.
  const fixture = "H4sIANIgEWsC/+1YPWhUQRD+9t2/yV3exUsgEcIZMGpMIzY2yVNRUyVECxUR9GKukIQ7OWy0MRqvFAQrxSaQxiZq4U9IAkmXQohoIQjCnZZWgoJFcuvM3D65U4scaDCy32Nn583s7M57M7vv7b5aTZamn3SW8RMGEEBFxxCukSkqMf/GBem1Ztavo1S0xZZCLEqBDIcwH38Z4RhyvMtw8Di4TBT4QOUcLmM4n8umNxFHxIeMYh/6iSo8IEkCHeJVq9CLQrcLfSQtF4QeEsltof3UtqTOYtUb7j1osviM0y26BLjf52LzTiT70YYVzuLrd1S1bQiHC5cyE/+moivYjBlQ3AazuWwhM1FCigI4g686DXzxZ+pS2so3V65A8m/18shv5HedIDAJfUESvIh2PA2wJqJOYZ0mXR5xlcUVrMnSWsU2XoRl0rp1kzYuydxMdAwtwiclpV2yXXv4+fXQ6Ih3XiSTpjfOpV3sATRusAUZJ35oAHalVyz2Cb0pve4QvlNoihKR6p6RNsMcn5I2t0TbQ+McELzxdtfwe4gvfjrxoqv40dtL/Oxg+Vpq9q03jW76vIyRPV9T6FN96v49xpzn18pM/fdCO35ZBqKOa3zX5pvVgkWyYSTl3SWRkCcMYyfVDt3LK4c2Bk04yrEhopYCA04rnnG/tKagLgQWFhYWFhYWFhYWWxFKfoKrP/u8FQiZ7UTEnOusU6nYY5L/Fidpk5mnLWYax5CjuoCrDeVPO0LK70tt0MY/L2ScptELGMeo+DHecP7SdlDVPs+GDd0/N4UaHb/SiJ9/efzvvsbEiwAWAAA=";
  const compressed = Uint8Array.from(atob(fixture), (char) => char.charCodeAt(0));
  const bytes = gunzipSync(compressed);
  const db = { from: () => null, storage: { from: () => ({ download: async () => ({ data: new Blob([bytes as any]), error: null }) }) } };
  const loaded = await loadMaterialFiles(db, [{ title: "stary.xls", kind: "file", path: "t/stary.xls" }], { pdfAs: "file", textOnly: false });
  assertEquals(loaded.materials[0].status, "ok");
  assert(loaded.materials[0].text?.includes("A1: 2 | B1: 3 | C1: =A1+B1"));
});

Deno.test("poškozený a prázdný Office materiál vrátí konkrétní důvod", async () => {
  const payloads: Record<string, Uint8Array> = { "t/bad.xlsx": strToU8("bad"), "t/empty.pptx": new Uint8Array() };
  const db = { from: () => null, storage: { from: () => ({ download: async (path: string) => ({ data: new Blob([payloads[path] as any]), error: null }) }) } };
  const loaded = await loadMaterialFiles(db, [
    { title: "bad.xlsx", kind: "file", path: "t/bad.xlsx" },
    { title: "empty.pptx", kind: "file", path: "t/empty.pptx" },
  ], { pdfAs: "file", textOnly: false });
  assert(loaded.materials[0].reason?.includes("poškozený"));
  assert(loaded.materials[1].reason?.includes("prázdný"));
});

Deno.test("kontextový prompt s podklady zůstává sokratovský a nevymýšlí zdroje", () => {
  const prompt = buildTutorSystemPrompt({ mode: "context", question: "Úkol", snippets: [{ title: "Lekce 6", kind: "Lekce k úkolu", text: "Text" }] });
  assert(prompt.includes("NIKDY nedáváš přímou odpověď"));
  assert(prompt.includes("ani z nich nikdy neprozrazuj hotovou odpověď"));
  assert(prompt.includes("ZDROJ 1: Lekce 6"));
  assert(prompt.includes("Nevymýšlej názvy učebnic"));
  const plain = buildTutorSystemPrompt({ mode: "context", question: "Úkol" });
  assert(!plain.includes("PODKLADY K ÚKOLU"));
});
