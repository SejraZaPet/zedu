import { describe, expect, it } from "vitest";
import { defaultDiaryTimes, practicePresetLabel, studentDiaryDays, studentDiaryWeekStarts, sumDiaryHours, validateDiaryPhotoSelection } from "./student-diary-ui";

const entry = { time_from: "07:30:00", time_to: "14:30:00", created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z" };

describe("žákovský deník – čisté UI funkce", () => {
  it("nový den použije čas naposledy vytvořeného zápisu", () => {
    expect(defaultDiaryTimes([entry, { ...entry, time_from: "08:00:00", time_to: "15:30:00", created_at: "2026-12-02T08:00:00Z" }])).toEqual({ from: "08:00", to: "15:30" });
  });
  it("bez historie použije 07:00–15:00", () => expect(defaultDiaryTimes([])).toEqual({ from: "07:00", to: "15:00" }));
  it("čipy obsahují aktuální týden jen jednou a řadí od nejnovějšího", () => {
    expect(studentDiaryWeekStarts(["2026-11-30", "2026-12-07"], "2026-12-07")).toEqual(["2026-12-07", "2026-11-30"]);
  });
  it("ukáže všechny plánované dny a zachová uložený den mimo aktuální turnus", () => {
    const days = [
      { date: "2026-12-07", week: "2026-W50", week_start: "2026-12-07", planned: true, reason: "Praxe" },
      { date: "2026-12-08", week: "2026-W50", week_start: "2026-12-07", planned: false, reason: "Bez praxe" },
      { date: "2026-12-09", week: "2026-W50", week_start: "2026-12-07", planned: false, reason: "Bez praxe" },
    ];
    expect(studentDiaryDays(days, [{ work_date: "2026-12-08" }]).map(day => day.date)).toEqual(["2026-12-07", "2026-12-08"]);
  });
  it("součet hodin ignoruje chybějící dopočtenou hodnotu", () => expect(sumDiaryHours([{ hours: 7.5 }, { hours: null }, { hours: 7.5 }])).toBe(15));
  it("popisek režimu rozliší liché týdny", () => expect(practicePresetLabel({ week_parity: "odd", fixed_block: false })).toBe("Liché týdny"));
  it("fotky před uložením omezí na tři obrázky", () => {
    const photo = { type: "image/jpeg", size: 100 };
    expect(() => validateDiaryPhotoSelection(2, [photo, photo])).toThrow("nejvýše 3 fotky");
    expect(() => validateDiaryPhotoSelection(0, [{ type: "application/pdf", size: 100 }])).toThrow("JPEG");
    expect(() => validateDiaryPhotoSelection(0, [photo, photo, photo])).not.toThrow();
  });
});
