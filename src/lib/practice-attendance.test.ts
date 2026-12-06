import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), responses: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc, from: mock.from } }));
import { attendanceCellState, attendanceCounts, nextAttendanceStatus, saveAttendance, loadAttendanceGrid, type AttendanceCell } from "./practice-attendance";
const cell: AttendanceCell = { school_id: "S", class_id: "A", student_id: "Z", day: "2026-12-01", first_name: "Testovací", last_name: "Žák", planned: true, status: null, can_write: false, diary_status: null, diary_from: null, diary_to: null, diary_hours: null, diary_absent: null, diary_confirmation: null };
const diary = { ...cell, diary_status: "P", diary_from: "07:00:00", diary_to: "15:00:00", diary_hours: 8, diary_absent: false, diary_confirmation: "confirmed" };
const writable = { ...diary, can_write: true };
beforeEach(() => { vi.clearAllMocks(); const builder = { select: vi.fn(), eq: vi.fn(), single: vi.fn(() => Promise.resolve(mock.responses.shift())) }; builder.select.mockReturnValue(builder); builder.eq.mockReturnValue(builder); mock.from.mockReturnValue(builder); });
describe("docházka odvozená z potvrzení pracoviště", () => {
  it("cyklus opravy zůstává P → N → O → P", () => expect([null, "P", "N", "O"].map(nextAttendanceStatus)).toEqual(["P", "N", "O", "P"]));
  it("potvrzený den ukáže P a časy", () => expect(attendanceCellState(diary)).toMatchObject({ status: "P", source: "diary", confirmation: "confirmed", from: "07:00:00", to: "15:00:00", hours: 8 }));
  it("potvrzená nepřítomnost ukáže N a nula hodin", () => expect(attendanceCellState({ ...diary, diary_status: "N", diary_absent: true, diary_hours: 0 })).toMatchObject({ status: "N", confirmation: "confirmed", hours: 0 }));
  it("odeslaný nepotvrzený den je pouze čekající s orientačními časy", () => expect(attendanceCellState({ ...diary, diary_confirmation: "pending" })).toMatchObject({ status: "P", confirmation: "pending", hours: 8 }));
  it("draft, vrácený a prázdný plánovaný den nic neodvodí", () => {
    expect(attendanceCellState(cell)).toMatchObject({ source: "none" });
    expect(attendanceCellState({ ...cell, diary_status: "P" })).toMatchObject({ source: "none" });
  });
  it("ruční oprava vítězí, ale počítá se jen nad potvrzeným dnem", () => expect(attendanceCellState({ ...writable, status: "O" })).toMatchObject({ status: "O", source: "manual", confirmation: "confirmed" }));
  it("součty P/N/O zahrnují jen potvrzené dny a čekající zvlášť", () => expect(attendanceCounts([
    { ...diary, planned: false }, cell,
    { ...writable, status: "P" }, { ...writable, status: "N" }, { ...writable, status: "O" }, diary,
    { ...diary, diary_status: "N", diary_confirmation: "pending" }, { ...diary, diary_confirmation: "pending" },
  ])).toEqual({ confirmed: { P: 2, N: 1, O: 1 }, pending: { P: 1, N: 1, O: 0 } }));
  it.each([{ ...writable, planned: false }, { ...writable, can_write: false }, { ...writable, diary_confirmation: "pending" }])("třídní, čekající ani neplánovaný den neopraví", async c => { await expect(saveAttendance(c, "P", "Ověřeno")).rejects.toThrow(); expect(mock.rpc).not.toHaveBeenCalled(); });
  it("oprava bez krátkého důvodu se neodešle", async () => { await expect(saveAttendance(writable, "P", "  ")).rejects.toThrow("důvod"); expect(mock.rpc).not.toHaveBeenCalled(); });
  it("potvrdí až přesný uložený a přečtený stav včetně důvodu", async () => { const row = { ...writable, id: "I", status: "P", correction_reason: "Ověřeno" }; mock.rpc.mockResolvedValue({ data: [row], error: null }); mock.responses = [{ data: row, error: null }]; await expect(saveAttendance(writable, "P", "Ověřeno")).resolves.toBeUndefined(); expect(mock.rpc).toHaveBeenCalledWith("practice_attendance_save", { p_class: "A", p_student: "Z", p_day: "2026-12-01", p_status: "P", p_reason: "Ověřeno" }); });
  it("odlišný read-back nepotvrzuje", async () => { mock.rpc.mockResolvedValue({ data: [{ ...writable, id: "I", status: "P", correction_reason: "Ověřeno" }], error: null }); mock.responses = [{ data: { ...writable, status: "N", correction_reason: "Ověřeno" }, error: null }]; await expect(saveAttendance(writable, "P", "Ověřeno")).rejects.toThrow(); });
  it("zamítnutí opravy nezamění za úspěch a neopakuje jej", async () => { mock.rpc.mockResolvedValue({ data: null, error: { code: "42501" } }); await expect(saveAttendance(writable, "P", "Ověřeno")).rejects.toThrow(); expect(mock.rpc).toHaveBeenCalledTimes(1); });
  it("načte všechny stránky pro 150 a více žáků", async () => { const pages = [Array(500).fill(cell), Array(500).fill(cell), Array(50).fill(cell)]; mock.rpc.mockImplementation(() => ({ range: vi.fn(() => Promise.resolve({ data: pages.shift(), error: null })) })); expect(await loadAttendanceGrid("A", "2026-12-01", "2026-12-07")).toHaveLength(1050); expect(mock.rpc).toHaveBeenCalledTimes(3); });
});

import { latestAttendanceWeek as latestWeekForTest } from "./practice-attendance";
it("výchozí týden = pondělí posledního týdne se zápisem", () => {
  expect(latestWeekForTest([{ day: "2026-12-03", status: null, diary_status: "P" }, { day: "2026-12-10", status: null, diary_status: null }])).toBe("2026-11-30");
  expect(latestWeekForTest([{ day: "2026-12-06", status: "N" }])).toBe("2026-11-30");
  expect(latestWeekForTest([{ day: "2026-12-07", status: null }])).toBeNull();
});
