import { isPracticeField, practiceFieldLabel, type PracticeField } from "./practice-permissions";
import { blankPracticeContact, contactErrors, practiceContactSchema, companyConnectionSchema, type PracticeContactDraft } from './practice-contacts';

export interface EmployerImportRow extends Partial<PracticeContactDraft> { company_name: string; registration_number: string; company_address: string; name: string; address: string; field_keys: PracticeField[]; company_phone?:string;company_email?:string }
export interface EmployerPreview { row: EmployerImportRow; line: number; errors: string[] }
const key = (s: string) => s.trim().toLocaleLowerCase("cs");
export const workplaceDuplicateKey = (r: EmployerImportRow) => [r.registration_number || key(r.company_name), key(r.name), key(r.address)].join("|");
export const EMPLOYER_PAGE_SIZE = 20;
export function workplaceAssignable(site: {company_id:string;field_keys:readonly string[];archived_at:string|null}, companies:readonly {id:string;archived_at:string|null}[], field:string|readonly string[]|undefined) {
  const fields=(typeof field==="string"?[field]:field??[]).filter(Boolean);
  return !site.archived_at && fields.some(f=>site.field_keys.includes(f)) && companies.some(c=>c.id===site.company_id&&!c.archived_at);
}
export function employerPage<T>(rows: readonly T[], page: number) {
  const pages = Math.max(1, Math.ceil(rows.length / EMPLOYER_PAGE_SIZE));
  const current = Math.min(pages, Math.max(1, page));
  return { current, pages, rows: rows.slice((current - 1) * EMPLOYER_PAGE_SIZE, current * EMPLOYER_PAGE_SIZE) };
}
/** Read all authorized pages; never infer permissions from a truncated first response. */
export async function loadEmployerPages<T>(read: (from: number, to: number) => PromiseLike<{data: T[] | null; error: unknown}>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const result = await read(from, from + 499);
    if (result.error) throw new Error("Seznam zaměstnavatelů se nepodařilo načíst. Obnovte přehled.");
    const batch = result.data ?? [];
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}
export function employerDraftErrors(row: {company_name:string;registration_number:string;company_address:string;name:string;address:string;field_keys:readonly string[]}, allowed: readonly string[], existingCompany = false) {
  const errors: string[] = [];
  if (!row.name.trim() || row.name.trim().length > 200 || (!existingCompany && (!row.company_name.trim() || row.company_name.trim().length > 200))) errors.push("Vyplňte firmu a pracoviště (nejvýše 200 znaků).");
  if (!existingCompany && row.registration_number.trim() && !/^\d{8}$/.test(row.registration_number.trim())) errors.push("IČO musí mít 8 číslic.");
  if (row.address.trim().length > 500 || (!existingCompany && row.company_address.trim().length > 500)) errors.push("Adresa smí mít nejvýše 500 znaků.");
  if (!row.field_keys.length || row.field_keys.some(f => !isPracticeField(f) || !allowed.includes(f)) || new Set(row.field_keys).size !== row.field_keys.length) errors.push("Neplatný, duplicitní nebo nepovolený obor.");
  return errors;
}
export function workplaceInvitation(origin: string, token: string, expires: string) {
  if (!/^[a-f0-9]{64}$/.test(token) || !Number.isFinite(Date.parse(expires))) throw new Error("Příprava pozvánky nevrátila platný odkaz.");
  const url = `${new URL(origin).origin}/praxe/pozvanka#${token}`;
  return { url, text: `Pozvánka provozovny k Digitálnímu deníku Bezli: ${url}\nPlatnost do ${new Date(expires).toLocaleString("cs-CZ", {timeZone:"Europe/Prague"})}. Přijetí zatím není dostupné.` };
}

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
    const contact={...blankPracticeContact(),contact_name:get('kontakt jméno'),contact_role:get('kontakt funkce'),contact_phone:headers.includes('kontakt telefon')?get('kontakt telefon'):get('telefon'),contact_email:headers.includes('kontakt e-mail')?get('kontakt e-mail'):get('e-mail')};
    const corporate=companyConnectionSchema.safeParse({company_phone:get('firemní telefon'),company_email:get('firemní e-mail')});
    Object.assign(row,corporate.success?corporate.data:{company_phone:get('firemní telefon'),company_email:get('firemní e-mail')});
    if(!corporate.success)errors.push(...corporate.error.issues.map(i=>i.message));
    const parsedContact=practiceContactSchema.safeParse(contact);
    Object.assign(row,parsedContact.success?parsedContact.data:contact);
    errors.push(...contactErrors(contact));
    if (values.some((value,index) => /^[=+\-@]/.test(value.trimStart()) && !(['telefon','kontakt telefon'].includes(headers[index]) && parsedContact.success && parsedContact.data.contact_phone) && !(headers[index]==='firemní telefon'&&corporate.success&&corporate.data.company_phone))) errors.push("Buňky začínající =, +, - nebo @ nejsou povoleny; vložte prostý text bez vzorců.");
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
  if (current) return current.status === "signed" ? "signed" : "missing";
  return agreements.some(a => a.status === "signed" && a.valid_to && a.valid_to < day) ? "expired" : "missing";
}