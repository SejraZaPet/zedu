import { isPracticeField, practiceFieldLabel, type PracticeField } from "./practice-permissions";

export interface EmployerImportRow { company_name: string; registration_number: string; company_address: string; name: string; address: string; field_keys: PracticeField[] }
export interface EmployerPreview { row: EmployerImportRow; line: number; errors: string[] }
const key = (s: string) => s.trim().toLocaleLowerCase("cs");
export const workplaceDuplicateKey = (r: EmployerImportRow) => [r.registration_number || key(r.company_name), key(r.name), key(r.address)].join("|");

/** RFC-style quoted CSV cells, including multiline cells. No files leave the device during preview. */
export function csvCells(text: string): string[][] {
  const first = text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] ?? "";
  const delimiter = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') { if (quoted && source[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (c === delimiter && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) { if (c === "\r" && source[i + 1] === "\n") i++; row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (quoted) throw new Error("CSV obsahuje neukončené uvozovky.");
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function previewEmployerImport(text: string, allowed: readonly string[], existing: readonly EmployerImportRow[] = []): EmployerPreview[] {
  if (new TextEncoder().encode(text).length > 1_000_000) throw new Error("Soubor je příliš velký (nejvýše 1 MB).");
  const cells = csvCells(text); const headers = cells.shift()?.map(key) ?? [];
  const required = ["firma", "ičo", "adresa firmy", "pracoviště", "adresa", "obory"];
  if (required.some(h => !headers.includes(h))) throw new Error(`Chybí sloupce: ${required.filter(h => !headers.includes(h)).join(", ")}.`);
  if (cells.length < 1 || cells.length > 200) throw new Error("Import musí obsahovat 1 až 200 řádků.");
  const seen = new Set(existing.map(workplaceDuplicateKey));
  return cells.map((values, i) => {
    const get = (h: string) => values[headers.indexOf(h)] ?? "";
    const rawFields = get("obory").split(/[|,]/).map(s => key(s)).filter(Boolean);
    const fields = rawFields.map(s => isPracticeField(s) ? s : (["hotelnictvi", "kombinovane_lyceum", "vyrobce_potravin", "kuchar_cisnik", "podnikani", "ekonomika"] as PracticeField[]).find(f => key(practiceFieldLabel(f)) === s));
    const row: EmployerImportRow = { company_name: get("firma"), registration_number: get("ičo"), company_address: get("adresa firmy"), name: get("pracoviště"), address: get("adresa"), field_keys: fields.filter((f): f is PracticeField => !!f) };
    const errors: string[] = [];
    if (values.some(value => /^[=+\-@]/.test(value.trimStart()))) errors.push("Buňky začínající =, +, - nebo @ nejsou povoleny; vložte prostý text bez vzorců.");
    if (!row.company_name || row.company_name.length > 200 || !row.name || row.name.length > 200) errors.push("Vyplňte firmu a pracoviště (nejvýše 200 znaků).");
    if (row.registration_number && !/^\d{8}$/.test(row.registration_number)) errors.push("IČO musí mít 8 číslic.");
    if (row.address.length > 500 || row.company_address.length > 500) errors.push("Adresa smí mít nejvýše 500 znaků.");
    if (!fields.length || fields.some(f => !f || !allowed.includes(f)) || new Set(fields).size !== fields.length) errors.push("Neplatný, duplicitní nebo nepovolený obor.");
    const id = workplaceDuplicateKey(row); if (seen.has(id)) errors.push("Duplicitní pracoviště."); seen.add(id);
    return { row, line: i + 2, errors };
  });
}
export function agreementState(agreements: readonly { status: string; valid_from: string; valid_to: string | null; created_at: string }[], day: string) {
  const current = [...agreements].filter(a => a.valid_from <= day && (!a.valid_to || a.valid_to >= day)).sort((a,b) => b.valid_from.localeCompare(a.valid_from) || b.created_at.localeCompare(a.created_at))[0];
  return current?.status === "signed" ? "signed" : agreements.some(a => a.status === "signed" && a.valid_to && a.valid_to < day) ? "expired" : "missing";
}