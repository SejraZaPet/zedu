import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ insert: vi.fn(), from: vi.fn(), responses: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
import { savePracticePeriod, practicePeriodSaveError } from "./practice-data";
const input = { class_id: "ea31ecae-be78-457d-9376-62a5723b4b75", school_id: "17840203-9bd6-47fc-97c3-726c4da82667", valid_from: "2026-11-30", valid_to: "2027-08-31", note: null, created_by: "admin" };
const row = { ...input, id: "period" };
beforeEach(() => {
  vi.clearAllMocks(); mock.responses = [];
  const builder = { insert: mock.insert, select: vi.fn(), eq: vi.fn(), single: vi.fn(() => Promise.resolve(mock.responses.shift())) };
  mock.insert.mockReturnValue(builder); builder.select.mockReturnValue(builder); builder.eq.mockReturnValue(builder); mock.from.mockReturnValue(builder);
});
describe("potvrzení uložení období Č3.A", () => {
  it("odešle Tynino období 30. 11. 2026–31. 5. 2027 a poznámku pro Č3.A", async () => {
    const expected = { ...input, valid_to: "2027-05-31", note: "Praxe Č3.A" };
    mock.responses = [{ data: { ...expected, id: "period" }, error: null }, { data: { ...expected, id: "period" }, error: null }];
    await expect(savePracticePeriod(expected)).resolves.toBeUndefined();
    expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({ class_id: "ea31ecae-be78-457d-9376-62a5723b4b75", valid_from: "2026-11-30", valid_to: "2027-05-31", note: "Praxe Č3.A" }));
    expect(mock.insert).toHaveBeenCalledTimes(1);
  });
  it("potvrdí až přesná data přečtená po uložení", async () => {
    mock.responses = [{ data: row, error: null }, { data: row, error: null }];
    await expect(savePracticePeriod(input)).resolves.toBeUndefined();
    expect(mock.insert).toHaveBeenCalledWith(input); expect(mock.from).toHaveBeenCalledTimes(2);
  });
  it("prázdné potvrzení nikdy nepovažuje za uložení", async () => {
    mock.responses = [{ data: null, error: null }]; await expect(savePracticePeriod(input)).rejects.toThrow();
  });
  it.each(["class_id", "school_id", "valid_from", "valid_to"] as const)("odlišné %s v read-back odmítne", async field => {
    mock.responses = [{ data: row, error: null }, { data: { ...row, [field]: "other" }, error: null }];
    await expect(savePracticePeriod(input)).rejects.toThrow();
  });
  it("obrácené období neodešle", async () => {
    await expect(savePracticePeriod({ ...input, valid_to: "2026-11-29" })).rejects.toThrow(); expect(mock.insert).not.toHaveBeenCalled();
  });
  it("zamítnutí práv zůstává chybou, neopakuje zápis", async () => {
    mock.responses = [{ data: null, error: { code: "42501" } }];
    await expect(savePracticePeriod(input)).rejects.toThrow(); expect(mock.insert).toHaveBeenCalledTimes(1); expect(mock.from).toHaveBeenCalledTimes(1);
  });
  it("síťové selhání read-back nikdy nepotvrdí", async () => {
    mock.responses = [{ data: row, error: null }, { data: null, error: { code: "FETCH" } }]; await expect(savePracticePeriod(input)).rejects.toThrow();
  });
  it("rozlišuje oprávnění, rozsah a chybějící obor od neznámé chyby", () => {
    expect(practicePeriodSaveError({ code: "42501" })).not.toEqual(practicePeriodSaveError(null));
    expect(practicePeriodSaveError({ code: "23514" })).not.toEqual(practicePeriodSaveError(null));
    expect(practicePeriodSaveError({ message: "Třída nemá zvolený obor praxe" })).not.toEqual(practicePeriodSaveError(null));
  });
});
