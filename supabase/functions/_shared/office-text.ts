// Čisté extraktory textu z Office souborů. Bez Deno a síťových importů;
// ZIP a starý XLS dodává volající, takže jádro lze testovat ve Vitestu i Deno.

export const OFFICE_MAX_TEXT_CHARS = 12000;

export type OfficeTextFailure =
  | "empty"
  | "corrupt"
  | "legacy_xls"
  | "unsupported";

export class OfficeTextError extends Error {
  constructor(public readonly code: OfficeTextFailure) {
    super(code);
    this.name = "OfficeTextError";
  }
}

export type UnzipSync = (bytes: Uint8Array) => Record<string, Uint8Array>;

interface XlsCell {
  v?: unknown;
  w?: string;
  f?: string;
  t?: string;
}

interface XlsWorksheet {
  "!ref"?: string;
  [address: string]: unknown;
}

export interface XlsWorkbook {
  SheetNames: string[];
  Sheets: Record<string, XlsWorksheet>;
  Workbook?: { Sheets?: Array<{ Hidden?: number }> };
}

export interface SpreadsheetExtractorDeps {
  unzipSync?: UnzipSync;
  readXls?: (bytes: Uint8Array) => XlsWorkbook;
}

const decoder = new TextDecoder();

function decodeXml(value: string): string {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|#39);/gi,
    (whole, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower === "amp") return "&";
      if (lower === "lt") return "<";
      if (lower === "gt") return ">";
      if (lower === "quot") return '"';
      if (lower === "apos" || lower === "#39") return "'";
      const radix = lower.startsWith("#x") ? 16 : 10;
      const raw = lower.startsWith("#x") ? lower.slice(2) : lower.slice(1);
      const code = Number.parseInt(raw, radix);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    },
  );
}

function attributes(source: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (
    const match of source.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)
  ) {
    out[match[1]] = decodeXml(match[2] ?? match[3] ?? "");
  }
  return out;
}

function tagText(xml: string, tag: string): string {
  const expression = new RegExp(
    `<(?:\\w+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:\\w+:)?${tag}>`,
    "g",
  );
  return [...xml.matchAll(expression)].map((match) => decodeXml(match[1])).join(
    "",
  );
}

function columnNumber(reference: string): number {
  const letters = /^([A-Z]+)/i.exec(reference)?.[1]?.toUpperCase() ?? "";
  let result = 0;
  for (const letter of letters) {
    result = result * 26 + letter.charCodeAt(0) - 64;
  }
  return result;
}

function rowNumber(reference: string): number {
  return Number(/^[A-Z]+(\d+)/i.exec(reference)?.[1] ?? 0);
}

function limitedText(
  lines: string[],
  truncated: boolean,
  kind: "spreadsheet" | "presentation",
  maxChars: number,
): string {
  const suffix = kind === "spreadsheet"
    ? "(tabulka byla zkrácena)"
    : "(prezentace byla zkrácena)";
  let body = lines.join("\n").trim();
  if (body.length > maxChars) truncated = true;
  if (!truncated) return body;
  const ending = `\n${suffix}`;
  body = body.slice(0, Math.max(0, maxChars - ending.length)).trimEnd();
  return `${body}${ending}`.slice(0, maxChars);
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  const xml = decoder.decode(files["xl/sharedStrings.xml"] ?? new Uint8Array());
  return [...xml.matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)]
    .map((match) => tagText(match[1], "t"));
}

interface SheetDescriptor {
  name: string;
  path: string;
  hidden: boolean;
}

function workbookSheets(files: Record<string, Uint8Array>): SheetDescriptor[] {
  const workbook = decoder.decode(files["xl/workbook.xml"] ?? new Uint8Array());
  const relationships = decoder.decode(
    files["xl/_rels/workbook.xml.rels"] ?? new Uint8Array(),
  );
  const targets = new Map<string, string>();
  for (
    const match of relationships.matchAll(
      /<Relationship\b([^>]*)\/?>(?:<\/Relationship>)?/g,
    )
  ) {
    const attrs = attributes(match[1]);
    if (!attrs.Id || !attrs.Target) continue;
    const target = attrs.Target.replace(/^\//, "");
    const path = target.startsWith("xl/") ? target : `xl/${target}`;
    if (!path.includes("..")) targets.set(attrs.Id, path);
  }

  const sheets = [
    ...workbook.matchAll(
      /<(?:\w+:)?sheet\b([^>]*)\/?>(?:<\/(?:\w+:)?sheet>)?/g,
    ),
  ]
    .map((match, index) => {
      const attrs = attributes(match[1]);
      const relationId = attrs["r:id"] ?? attrs.id;
      return {
        name: attrs.name || `List ${index + 1}`,
        path: targets.get(relationId) ?? `xl/worksheets/sheet${index + 1}.xml`,
        hidden: attrs.state === "hidden" || attrs.state === "veryHidden",
      };
    });
  if (sheets.length) return sheets;

  return Object.keys(files)
    .filter((path) => /^xl\/worksheets\/sheet\d+\.xml$/.test(path))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]))
    .map((path, index) => ({ name: `List ${index + 1}`, path, hidden: false }));
}

function xlsxCellText(
  cellXml: string,
  attrs: Record<string, string>,
  strings: string[],
): string {
  const rawValue = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(cellXml)
    ?.[1];
  const value = rawValue == null ? "" : decodeXml(rawValue);
  let display = value;
  if (attrs.t === "s") display = strings[Number(value)] ?? "";
  else if (attrs.t === "inlineStr") display = tagText(cellXml, "t");
  else if (attrs.t === "b") {
    display = value === "1" ? "PRAVDA" : value === "0" ? "NEPRAVDA" : value;
  }

  const rawFormula = /<(?:\w+:)?f\b[^>]*>([\s\S]*?)<\/(?:\w+:)?f>/.exec(cellXml)
    ?.[1];
  const formula = rawFormula == null ? "" : decodeXml(rawFormula).trim();
  const reference = attrs.r || "Buňka";
  if (formula && display) return `${reference}: =${formula} → ${display}`;
  if (formula) return `${reference}: =${formula}`;
  return display ? `${reference}: ${display}` : "";
}

function xlsxSheetLines(
  xml: string,
  strings: string[],
): { lines: string[]; truncated: boolean } {
  const lines: string[] = [];
  let truncated = false;
  let fallbackRow = 0;
  for (
    const rowMatch of xml.matchAll(
      /<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/g,
    )
  ) {
    fallbackRow += 1;
    const rowAttrs = attributes(rowMatch[1]);
    const currentRow = Number(rowAttrs.r) || fallbackRow;
    const cells: string[] = [];
    for (
      const cellMatch of rowMatch[2].matchAll(
        /<(?:\w+:)?c\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?c>/g,
      )
    ) {
      const attrs = attributes(cellMatch[1]);
      const reference = attrs.r || "";
      const actualRow = rowNumber(reference) || currentRow;
      const actualColumn = columnNumber(reference) || cells.length + 1;
      const text = xlsxCellText(cellMatch[2], {
        ...attrs,
        r: reference || `Buňka ${actualRow}`,
      }, strings);
      if (!text) continue;
      if (actualRow > 200 || actualColumn > 30) {
        truncated = true;
        continue;
      }
      cells.push(text);
    }
    if (cells.length) lines.push(cells.join(" | "));
  }
  return { lines, truncated };
}

function extractXlsx(
  bytes: Uint8Array,
  unzipSync: UnzipSync | undefined,
  maxChars: number,
): string {
  if (!unzipSync) throw new OfficeTextError("corrupt");
  const files = unzipSync(bytes);
  if (!files["xl/workbook.xml"]) throw new OfficeTextError("corrupt");
  const strings = sharedStrings(files);
  const sheets = workbookSheets(files).filter((sheet) => !sheet.hidden);
  const lines: string[] = [];
  let truncated = sheets.length > 5;
  let included = 0;
  for (const sheet of sheets) {
    if (included >= 5) break;
    const source = files[sheet.path];
    if (!source) throw new OfficeTextError("corrupt");
    const parsed = xlsxSheetLines(decoder.decode(source), strings);
    truncated ||= parsed.truncated;
    if (!parsed.lines.length) continue;
    included += 1;
    lines.push(`List: ${sheet.name}`, ...parsed.lines);
  }
  if (!lines.length) throw new OfficeTextError("empty");
  return limitedText(lines, truncated, "spreadsheet", maxChars);
}

function xlsRange(
  reference: string,
): { startRow: number; startCol: number; endRow: number; endCol: number } {
  const [start, end = start] = reference.split(":");
  const parse = (cell: string) => ({
    row: rowNumber(cell.replace(/^\$/, "")),
    col: columnNumber(cell.replace(/^\$/, "")),
  });
  const first = parse(start.replace(/\$/g, ""));
  const last = parse(end.replace(/\$/g, ""));
  return {
    startRow: first.row,
    startCol: first.col,
    endRow: last.row,
    endCol: last.col,
  };
}

function xlsAddress(row: number, col: number): string {
  let value = col;
  let letters = "";
  while (value > 0) {
    value -= 1;
    letters = String.fromCharCode(65 + (value % 26)) + letters;
    value = Math.floor(value / 26);
  }
  return `${letters}${row}`;
}

function xlsCellDisplay(cell: XlsCell): string {
  if (cell.t === "b") {
    return cell.v === true || cell.v === 1 ? "PRAVDA" : "NEPRAVDA";
  }
  if (cell.v == null) return cell.w ?? "";
  if (typeof cell.v === "object") return cell.w ?? "";
  return String(cell.v);
}

function extractXls(
  bytes: Uint8Array,
  readXls: SpreadsheetExtractorDeps["readXls"],
  maxChars: number,
): string {
  if (!readXls) throw new OfficeTextError("legacy_xls");
  const workbook = readXls(bytes);
  if (!workbook || !Array.isArray(workbook.SheetNames) || !workbook.Sheets) {
    throw new OfficeTextError("corrupt");
  }
  const visible = workbook.SheetNames
    .map((name, index) => ({ name, index, sheet: workbook.Sheets[name] }))
    .filter((entry) =>
      (workbook.Workbook?.Sheets?.[entry.index]?.Hidden ?? 0) === 0
    );
  const lines: string[] = [];
  let truncated = visible.length > 5;
  let included = 0;
  for (const { name, sheet } of visible) {
    if (included >= 5) break;
    if (!sheet?.["!ref"]) continue;
    const range = xlsRange(sheet["!ref"]);
    const sheetLines: string[] = [];
    for (let row = Math.max(1, range.startRow); row <= range.endRow; row += 1) {
      const cells: string[] = [];
      for (
        let col = Math.max(1, range.startCol);
        col <= range.endCol;
        col += 1
      ) {
        const address = xlsAddress(row, col);
        const cell = sheet[address] as XlsCell | undefined;
        if (!cell) continue;
        const display = xlsCellDisplay(cell);
        const formula = typeof cell.f === "string" ? cell.f.trim() : "";
        if (!formula && !display) continue;
        if (row > 200 || col > 30) {
          truncated = true;
          continue;
        }
        cells.push(
          formula
            ? `${address}: =${formula}${display ? ` → ${display}` : ""}`
            : `${address}: ${display}`,
        );
      }
      if (cells.length) sheetLines.push(cells.join(" | "));
    }
    if (!sheetLines.length) continue;
    included += 1;
    lines.push(`List: ${name}`, ...sheetLines);
  }
  if (!lines.length) throw new OfficeTextError("empty");
  return limitedText(lines, truncated, "spreadsheet", maxChars);
}

/** Vrací text listů; XLSX používá dodaný fflate, starý XLS dodaný SheetJS reader. */
export async function extractSpreadsheetText(
  bytes: Uint8Array,
  ext: string,
  deps: SpreadsheetExtractorDeps = {},
  maxChars = OFFICE_MAX_TEXT_CHARS,
): Promise<string> {
  if (!bytes.length) throw new OfficeTextError("empty");
  try {
    const normalized = ext.toLowerCase().replace(/^\./, "");
    if (normalized === "xlsx") {
      return extractXlsx(bytes, deps.unzipSync, maxChars);
    }
    if (normalized === "xls") return extractXls(bytes, deps.readXls, maxChars);
    throw new OfficeTextError("unsupported");
  } catch (error) {
    if (error instanceof OfficeTextError) throw error;
    throw new OfficeTextError("corrupt");
  }
}

/** Textová vrstva PPTX: jednotlivé slidy, bez obrázků, grafů a formátování. */
export async function extractPresentationText(
  bytes: Uint8Array,
  unzipSync?: UnzipSync,
  maxChars = OFFICE_MAX_TEXT_CHARS,
): Promise<string> {
  if (!bytes.length) throw new OfficeTextError("empty");
  try {
    if (!unzipSync) throw new OfficeTextError("corrupt");
    const files = unzipSync(bytes);
    const slides = Object.keys(files)
      .filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))
      .sort((a, b) =>
        Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0])
      );
    if (!slides.length) throw new OfficeTextError("corrupt");
    const lines: string[] = [];
    for (const path of slides) {
      const number = Number(path.match(/\d+/)?.[0]);
      const xml = decoder.decode(files[path]);
      const paragraphs = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
        .map((match) => tagText(match[1], "t").trim())
        .filter(Boolean);
      if (!paragraphs.length) continue;
      lines.push(`Slide ${number}`, ...paragraphs);
    }
    if (!lines.length) throw new OfficeTextError("empty");
    return limitedText(lines, false, "presentation", maxChars);
  } catch (error) {
    if (error instanceof OfficeTextError) throw error;
    throw new OfficeTextError("corrupt");
  }
}
