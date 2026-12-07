// @vitest-environment node
import { describe, expect, it } from "vitest";
import { weekDefaultTimes, defaultDiaryTimes, diaryEditorDirty, diarySubmissionCounts, missingPlannedDiaryDays, practicePresetLabel, studentDiaryDays, studentDiaryOfferedWeekStarts, studentDiaryWeekStarts, sumDiaryHours, validateDiaryPhotoSelection } from "./student-diary-ui";

const entry = { time_from: "07:30:00", time_to: "14:30:00", created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z" };

const offeredInput = {
  today: "2026-12-07", savedWeeks: [], schoolId: "school", classId: "class", studentId: "student",
  placements: [{ class_id: "class", valid_from: "2026-11-30", ended_at: null }],
  presets: [{ class_id: "class", student_id: null, valid_from: "2025-01-01", valid_to: "2027-06-30", weekdays: [1, 2, 3, 4, 5], week_parity: "odd", fixed_block: false, ended_at: null }],
};

describe("nabídka týdnů praxe", () => {
  it("nabídne nezapsaný lichý týden od 30. 11. i aktuální sudý týden 7. 12.", () => {
    expect(studentDiaryOfferedWeekStarts(offeredInput)).toEqual(["2026-12-07", "2026-11-30"]);
  });
  it("nenabízí historický sudý týden bez praxe", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, today: "2026-12-21" })).toEqual(["2026-12-21", "2026-12-14", "2026-11-30"]);
  });
  it("uložené týdny zachová i mimo praxi a limit 60 týdnů", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, today: "2026-12-21", savedWeeks: ["2026-12-07", "2024-01-01"] })).toEqual(["2026-12-21", "2026-12-14", "2026-12-07", "2026-11-30", "2024-01-01"]);
  });
  it("začíná nejstarším aktivním přiřazením vybrané třídy", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, placements: [
      { class_id: "class", valid_from: "2026-12-07", ended_at: null },
      ...offeredInput.placements,
      { class_id: "other", valid_from: "2026-11-01", ended_at: null },
      { class_id: "class", valid_from: "2026-11-01", ended_at: "2026-11-29" },
    ] })).toEqual(["2026-12-07", "2026-11-30"]);
  });
  it("nezačíná před obdobím třídy a vyřadí týdny po jeho konci", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, today: "2026-12-21", periods: [{ valid_from: "2026-12-14", valid_to: "2026-12-18" }] })).toEqual(["2026-12-21", "2026-12-14"]);
  });
  it("používá zahrnující i vylučující výjimky deníku", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, today: "2026-12-21", exceptions: [
      { class_id: "class", student_id: "student", valid_from: "2026-11-30", valid_to: "2026-12-04", mode: "exclude", ended_at: null, note: "" },
      { class_id: "class", student_id: "student", valid_from: "2026-12-07", valid_to: "2026-12-07", mode: "include", ended_at: null, note: "" },
    ] })).toEqual(["2026-12-21", "2026-12-14", "2026-12-07"]);
  });
  it("nepřidává plánované týdny starší než 60 týdnů", () => {
    const weeks = studentDiaryOfferedWeekStarts({ ...offeredInput,
      placements: [{ class_id: "class", valid_from: "2025-01-01", ended_at: null }],
      presets: [{ ...offeredInput.presets[0], week_parity: "all" }],
    });
    expect(weeks.at(-1)).toBe("2025-10-13");
    expect(weeks).not.toContain("2025-10-06");
  });
  it("bez aktivního přiřazení ponechá jen uložené a aktuální týdny", () => {
    expect(studentDiaryOfferedWeekStarts({ ...offeredInput, placements: [], savedWeeks: ["2026-11-30"] })).toEqual(["2026-12-07", "2026-11-30"]);
  });
});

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

describe("výchozí čas z období", () => {
  const periods = [{ valid_from: "2026-11-30", valid_to: "2027-06-30", default_start_time: "06:30:00", default_end_time: "13:00:00" }];
  it("použije čas období", () => expect(weekDefaultTimes("2026-12-07", periods, [])).toEqual({ from: "06:30", to: "13:00" }));
  it("bez nastavení poslední čas žáka", () => expect(weekDefaultTimes("2026-12-07", [{ valid_from: "2026-11-30", valid_to: null }], [{ work_date: "2026-12-01", time_from: "08:00:00", time_to: "15:00:00", absent: false, created_at: "2026-12-01T10:00:00Z" } as never])).toEqual({ from: "08:00", to: "15:00" }));
  it("mimo období ignoruje", () => expect(weekDefaultTimes("2026-11-16", periods, [])).toEqual({ from: "07:00", to: "15:00" }));
});
