// @vitest-environment node
import { describe, it, expect } from "vitest";
import { csvCells, previewEmployerImport, agreementState } from "./practice-employers";
const header = "Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory\n";
describe("import zaměstnavatelů", () => {
  it("zachovává IČO a uvozovky", () => { const r = previewEmployerImport(header+'"Firma; A";00123456;;Kuchyně;;kuchar_cisnik', ["kuchar_cisnik"]); expect(r[0].row.registration_number).toBe("00123456"); expect(r[0].row.company_name).toBe("Firma; A"); expect(r[0].errors).toEqual([]); });
  it("odmítá cizí obor", () => expect(previewEmployerImport(header+"A;;;B;;ekonomika", ["hotelnictvi"])[0].errors).toContain("Neplatný, duplicitní nebo nepovolený obor."));
  it("odmítá duplicitní obor", () => expect(previewEmployerImport(header+"A;;;B;;ekonomika|ekonomika", ["ekonomika"])[0].errors.length).toBe(1));
  it("odmítá duplicitní pracoviště", () => expect(previewEmployerImport(header+"A;;;B;;ekonomika\na;;;b;;ekonomika", ["ekonomika"])[1].errors).toContain("Duplicitní pracoviště."));
  it("omezuje import na 200 řádků", () => expect(() => previewEmployerImport(header+Array(201).fill("A;;;B;;ekonomika").join("\n"), ["ekonomika"])).toThrow("1 až 200"));
  it("odmítá neuzavřený CSV", () => expect(() => csvCells('A;"B')).toThrow());
  it("čte víceřádkovou buňku", () => expect(csvCells('A;"B\nC"')[0][1]).toBe("B\nC"));
  it.each(["=1+1", "+SUM(1)", "-1+1", "@SUM(1)"])("odmítá tabulkový vzorec %s", value => { expect(previewEmployerImport(header+`${value};;;B;;ekonomika`, ["ekonomika"])[0].errors).toHaveLength(1); });
});
it("dohoda s platností do včetně daného dne je podepsaná", () => expect(agreementState([{ status:"signed", valid_from:"2026-12-01", valid_to:"2026-12-04", created_at:"2026-12-01" }], "2026-12-04")).toBe("signed"));
it("uplynulá dohoda varuje", () => expect(agreementState([{ status:"signed", valid_from:"2026-12-01", valid_to:"2026-12-03", created_at:"2026-12-01" }], "2026-12-04")).toBe("expired"));