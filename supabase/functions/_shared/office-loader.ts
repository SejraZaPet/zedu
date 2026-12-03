// Jediné místo se síťovými importy Office závislostí pro edge runtime.
// Samotné parsování je v čistém office-text.ts.
import {
  extractPresentationText,
  extractSpreadsheetText,
  OFFICE_MAX_TEXT_CHARS,
  OfficeTextError,
  type UnzipSync,
  type XlsWorkbook,
} from "./office-text.ts";

let unzipPromise: Promise<UnzipSync> | null = null;
let xlsReaderPromise: Promise<(bytes: Uint8Array) => XlsWorkbook> | null = null;

async function loadUnzip(): Promise<UnzipSync> {
  unzipPromise ??= import("https://esm.sh/fflate@0.8.2").then(
    (module) => (bytes: Uint8Array) =>
      module.unzipSync(bytes, {
        // Obrázky, vložená média a další data se vůbec nerozbalují.
        filter: (file) =>
          file.name === "xl/workbook.xml" ||
          file.name === "xl/_rels/workbook.xml.rels" ||
          file.name === "xl/sharedStrings.xml" ||
          /^xl\/worksheets\/sheet\d+\.xml$/.test(file.name) ||
          /^ppt\/slides\/slide\d+\.xml$/.test(file.name),
      }),
  );
  return unzipPromise;
}

async function loadXlsReader(): Promise<(bytes: Uint8Array) => XlsWorkbook> {
  if (!xlsReaderPromise) {
    xlsReaderPromise = import("https://esm.sh/xlsx@0.18.5").then((module) => {
      const imported = module as any;
      const candidate = imported.default ?? imported;
      const api = typeof candidate.read === "function" ? candidate : imported;
      if (typeof api.read !== "function") {
        throw new Error("XLS reader unavailable");
      }
      return (bytes: Uint8Array) =>
        api.read(bytes, {
          type: "array",
          cellFormula: true,
          cellDates: false,
          cellNF: false,
          cellStyles: false,
        }) as XlsWorkbook;
    }).catch((error) => {
      xlsReaderPromise = null;
      throw error;
    });
  }
  return xlsReaderPromise;
}

export async function extractOfficeAttachmentText(
  bytes: Uint8Array,
  kind: "spreadsheet" | "pptx",
  name: string,
  maxChars = OFFICE_MAX_TEXT_CHARS,
): Promise<string> {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (kind === "pptx") {
    return extractPresentationText(bytes, await loadUnzip(), maxChars);
  }
  if (ext === "xls") {
    let readXls: (bytes: Uint8Array) => XlsWorkbook;
    try {
      readXls = await loadXlsReader();
    } catch {
      throw new OfficeTextError("legacy_xls");
    }
    return extractSpreadsheetText(bytes, ext, { readXls }, maxChars);
  }
  return extractSpreadsheetText(
    bytes,
    "xlsx",
    { unzipSync: await loadUnzip() },
    maxChars,
  );
}
