// @vitest-environment node
// fflate v jsdom dostává Uint8Array z jiného realm; edge běh ověřují také Deno testy.
import { describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import {
  extractPresentationText,
  extractSpreadsheetText,
} from "../../supabase/functions/_shared/office-text";
import { attachmentUnreadableReason } from "../../supabase/functions/_shared/attachment-reasons";

// Převod jednoduchého XML do skutečného ZIPU, žádný vnější soubor ani síť.
const files = (entries: Record<string, string>) => zipSync(Object.fromEntries(
  Object.entries(entries).map(([path, xml]) => [path, strToU8(xml)]),
));

const workbook = (sheetTags: string) => `<?xml version="1.0"?><workbook xmlns:r="r"><sheets>${sheetTags}</sheets></workbook>`;
const relationships = (items: string) => `<Relationships>${items}</Relationships>`;
const relationship = (id: string, target: string) => `<Relationship Id="${id}" Target="${target}"/>`;

describe("Office text extraction", () => {
  it("reads shared and inline strings, values, booleans, errors and formulas across sheets", async () => {
    const bytes = files({
      "xl/workbook.xml": workbook('<sheet name="Výpočet" sheetId="1" r:id="r1"/><sheet name="Kontrola" sheetId="2" r:id="r2"/><sheet name="Skrytý" state="hidden" r:id="r3"/>'),
      "xl/_rels/workbook.xml.rels": relationships(`${relationship("r1", "worksheets/sheet1.xml")}${relationship("r2", "worksheets/sheet2.xml")}${relationship("r3", "worksheets/sheet3.xml")}`),
      "xl/sharedStrings.xml": '<sst><si><r><t>Žák &amp; vzorec</t></r></si></sst>',
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>A &amp; B</t></is></c><c r="C1"><v>2</v></c><c r="D1" t="b"><v>1</v></c><c r="E1" t="e"><v>#DIV/0!</v></c><c r="F1"><f>SUM(C1:C1)</f><v>2</v></c></row><row r="2"/></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1"><v>42</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet3.xml": '<worksheet><sheetData><row><c r="A1"><v>TAJNE</v></c></row></sheetData></worksheet>',
    });
    const text = await extractSpreadsheetText(bytes, "xlsx", { unzipSync });
    expect(text).toContain("List: Výpočet");
    expect(text).toContain("A1: Žák & vzorec");
    expect(text).toContain("B1: A & B");
    expect(text).toContain("C1: 2");
    expect(text).toContain("D1: PRAVDA");
    expect(text).toContain("E1: #DIV/0!");
    expect(text).toContain("F1: =SUM(C1:C1) → 2");
    expect(text).toContain("List: Kontrola\nA1: 42");
    expect(text).not.toContain("TAJNE");
  });

  it("keeps at most 200 rows and 30 columns and marks truncation", async () => {
    const rows = Array.from({ length: 201 }, (_, index) => {
      const row = index + 1;
      return `<row r="${row}"><c r="A${row}"><v>${row}</v></c>${row === 1 ? '<c r="AE1"><v>31</v></c>' : ""}</row>`;
    }).join("");
    const bytes = files({
      "xl/workbook.xml": workbook('<sheet name="Data" r:id="r1"/>'),
      "xl/_rels/workbook.xml.rels": relationships(relationship("r1", "worksheets/sheet1.xml")),
      "xl/worksheets/sheet1.xml": `<worksheet><sheetData>${rows}</sheetData></worksheet>`,
    });
    const text = await extractSpreadsheetText(bytes, "xlsx", { unzipSync });
    expect(text).toContain("A200: 200");
    expect(text).not.toContain("A201");
    expect(text).not.toContain("AE1");
    expect(text).toContain("(tabulka byla zkrácena)");
  });

  it("includes at most five visible sheets", async () => {
    const count = 7;
    const entries: Record<string, string> = {
      "xl/workbook.xml": workbook(Array.from({ length: count }, (_, i) => `<sheet name="List ${i + 1}" r:id="r${i + 1}"/>`).join("")),
      "xl/_rels/workbook.xml.rels": relationships(Array.from({ length: count }, (_, i) => relationship(`r${i + 1}`, `worksheets/sheet${i + 1}.xml`)).join("")),
    };
    for (let i = 1; i <= count; i++) {
      entries[`xl/worksheets/sheet${i}.xml`] = `<worksheet><sheetData><row><c r="A1"><v>${i}</v></c></row></sheetData></worksheet>`;
    }
    const text = await extractSpreadsheetText(files(entries), "xlsx", { unzipSync });
    expect(text).toContain("List: List 5\nA1: 5");
    expect(text).not.toContain("List: List 6");
    expect(text).toContain("(tabulka byla zkrácena)");
  });

  it("caps the complete spreadsheet text and preserves the shortening notice", async () => {
    const bytes = files({
      "xl/workbook.xml": workbook('<sheet name="Data" r:id="r1"/>'),
      "xl/_rels/workbook.xml.rels": relationships(relationship("r1", "worksheets/sheet1.xml")),
      "xl/sharedStrings.xml": `<sst><si><t>${"x".repeat(13000)}</t></si></sst>`,
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>',
    });
    const text = await extractSpreadsheetText(bytes, "xlsx", { unzipSync });
    expect(text.length).toBe(12000);
    expect(text.endsWith("(tabulka byla zkrácena)")).toBe(true);
  });

  it("reads PPTX by slide without images", async () => {
    const bytes = files({
      "ppt/slides/slide2.xml": '<p:sld xmlns:a="a"><a:p><a:r><a:t>Druhý &amp; poslední</a:t></a:r></a:p></p:sld>',
      "ppt/slides/slide1.xml": '<p:sld xmlns:a="a"><a:p><a:r><a:t>První</a:t></a:r></a:p></p:sld>',
      "ppt/media/image1.png": "not text",
    });
    const text = await extractPresentationText(bytes, unzipSync);
    expect(text).toBe("Slide 1\nPrvní\nSlide 2\nDruhý & poslední");
  });

  it("maps empty and corrupt files to a concrete unreadable reason", async () => {
    await expect(extractSpreadsheetText(new Uint8Array(), "xlsx", { unzipSync })).rejects.toMatchObject({ code: "empty" });
    await expect(extractSpreadsheetText(strToU8("not a zip"), "xlsx", { unzipSync })).rejects.toMatchObject({ code: "corrupt" });
    expect(attachmentUnreadableReason("prace.xlsx", "empty")).toContain("prázdný");
    expect(attachmentUnreadableReason("prace.xlsx", "corrupt")).toContain("poškozený");
    expect(attachmentUnreadableReason("stary.xls", "legacy_xls")).toBe("Excel ve starém formátu .xls AI nepřečte, uložte jako .xlsx");
    expect(attachmentUnreadableReason("foto.heic", "unsupported")).toContain("JPG nebo PNG");
  });
});
