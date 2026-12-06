import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), responses: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc, from: mock.from } }));
import { attendanceCounts, nextAttendanceStatus, saveAttendance, loadAttendanceGrid, type AttendanceCell } from "./practice-attendance";
const cell: AttendanceCell = { school_id: "S", class_id: "A", student_id: "Z", day: "2026-12-01", first_name: "Testovací", last_name: "Žák", planned: true, status: null, can_write: true };
beforeEach(() => { vi.clearAllMocks(); const builder = { select: vi.fn(), eq: vi.fn(), single: vi.fn(() => Promise.resolve(mock.responses.shift())) }; builder.select.mockReturnValue(builder); builder.eq.mockReturnValue(builder); mock.from.mockReturnValue(builder); });
describe("docházka P/N/O", () => {
  it("klik přepíná nezapsáno → přítomen → nepřítomen → omluven → přítomen", () => expect([null,"P","N","O"].map(nextAttendanceStatus)).toEqual(["P","N","O","P"]));
  it("dny bez praxe se nikdy nepočítají jako přítomné", () => expect(attendanceCounts([{ planned: false, status: "P" }, { planned: true, status: null }, { planned: true, status: "P" }, { planned: true, status: "N" }, { planned: true, status: "O" }])).toEqual({ P: 1, N: 1, O: 1 }));
  it.each([{ ...cell, planned: false }, { ...cell, can_write: false }])("bez plánované praxe či práva nevytváří zápis", async c => { await expect(saveAttendance(c,"P")).rejects.toThrow(); expect(mock.rpc).not.toHaveBeenCalled(); });
  it("potvrdí až přesný uložený a přečtený stav", async () => { const row = { ...cell, id: "I", status: "P" }; mock.rpc.mockResolvedValue({ data: row, error: null }); mock.responses = [{ data: row, error: null }]; await expect(saveAttendance(cell,"P")).resolves.toBeUndefined(); expect(mock.rpc).toHaveBeenCalledWith("practice_attendance_save", { p_class: "A", p_student: "Z", p_day: "2026-12-01", p_status: "P" }); });
  it("odlišný read-back nepotvrzuje", async () => { mock.rpc.mockResolvedValue({ data: { ...cell, id: "I", status: "P" }, error: null }); mock.responses = [{ data: { ...cell, status: "N" }, error: null }]; await expect(saveAttendance(cell,"P")).rejects.toThrow(); });
  it("zamítnutí zápisu nezamění za úspěch a neopakuje jej", async () => { mock.rpc.mockResolvedValue({ data: null, error: { code: "42501" } }); await expect(saveAttendance(cell,"P")).rejects.toThrow(); expect(mock.rpc).toHaveBeenCalledTimes(1); });
  it("načte všechny stránky pro 150 a více žáků", async () => { const pages = [Array(500).fill(cell), Array(500).fill(cell), Array(50).fill(cell)]; mock.rpc.mockImplementation(() => ({ range: vi.fn(() => Promise.resolve({ data: pages.shift(), error: null })) })); expect(await loadAttendanceGrid("A","2026-12-01","2026-12-07")).toHaveLength(1050); expect(mock.rpc).toHaveBeenCalledTimes(3); });
});
