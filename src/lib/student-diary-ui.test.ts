import { describe, expect, it } from "vitest";
import { defaultDiaryTimes, diaryEditorDirty, diarySubmissionCounts, missingPlannedDiaryDays, practicePresetLabel, studentDiaryDays, studentDiaryWeekStarts, sumDiaryHours, validateDiaryPhotoSelection } from "./student-diary-ui";

const entry = { time_from: "07:30:00", time_to: "14:30:00", created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z" };

describe("žákovský deník – čisté UI funkce", () => {
  it("nový den použije čas naposledy vytvořeného běžného zápisu", () => {
    expect(defaultDiaryTimes([entry, { ...entry, time_from: "08:00:00", time_to: "15:30:00", created_at: "2026-12-02T08:00:00Z" }])).toEqual({ from: "08:00", to: "15:30" });
    expect(defaultDiaryTimes([entry, { ...entry, time_from: "00:00:00", time_to: "00:00:00", absent: true, created_at: "2026-12-03T08:00:00Z" }])).toEqual({ from: "07:30", to: "14:30" });
  });
  it("bez historie použije 07:00–15:00", () => expect(defaultDiaryTimes([])).toEqual({ from: "07:00", to: "15:00" }));
  it("neuloženo vznikne po změně režimu, textu, času nebo přidání fotky", () => {
    const saved = { from: "07:00", to: "15:00", description: "Uloženo", absent: false };
    expect(diaryEditorDirty({ ...saved, pendingPhotos: 0 }, saved)).toBe(false);
    expect(diaryEditorDirty({ ...saved, description: "Změna", pendingPhotos: 0 }, saved)).toBe(true);
    expect(diaryEditorDirty({ ...saved, absent: true, pendingPhotos: 0 }, saved)).toBe(true);
    expect(diaryEditorDirty({ ...saved, pendingPhotos: 1 }, saved)).toBe(true);
  });
  it("nepřítomnost i obsah se počítají do vyplněnosti, chybějící jsou jen plánované dny", () => {
    const days = [
      { date: "2026-12-07", planned: true },
      { date: "2026-12-08", planned: true },
      { date: "2026-12-09", planned: true },
      { date: "2026-12-10", planned: false },
    ];
    expect(missingPlannedDiaryDays(days, [{ work_date: "2026-12-07" }, { work_date: "2026-12-08" }]).map(day => day.date)).toEqual(["2026-12-09"]);
    expect(missingPlannedDiaryDays(days, [{ work_date: "2026-12-07" }, { work_date: "2026-12-08" }, { work_date: "2026-12-09" }])).toEqual([]);
    expect(diarySubmissionCounts(2, 5)).toEqual({ recorded: 2, planned: 5, missing: 3 });
  });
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
  it("součet hodin nepřítomnost nikdy nezapočítá", () => expect(sumDiaryHours([{ hours: 7.5 }, { hours: 8, absent: true }, { hours: 7.5 }])).toBe(15));
  it("popisek režimu rozliší liché týdny", () => expect(practicePresetLabel({ week_parity: "odd", fixed_block: false })).toBe("Liché týdny"));
  it("fotky omezí na tři včetně již uložených", () => {
    const photo = { type: "image/jpeg", size: 100 };
    expect(() => validateDiaryPhotoSelection(2, [photo, photo])).toThrow("nejvýše 3 fotky");
    expect(() => validateDiaryPhotoSelection(3, [])).not.toThrow();
    expect(() => validateDiaryPhotoSelection(0, [{ type: "application/pdf", size: 100 }])).toThrow("JPEG");
    expect(() => validateDiaryPhotoSelection(0, [photo, photo, photo])).not.toThrow();
  });
});
