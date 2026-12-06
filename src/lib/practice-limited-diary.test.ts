import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), grid: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("./practice-attendance", () => ({ loadAttendanceGrid: mocks.grid }));
import { loadLimitedPracticeDiary } from "./practice-limited-diary";
describe("omezený třídní deník", () => {
  it("nepřebírá skrytý účet z legacy docházky ani žádná hodnocení", async () => {
    mocks.grid.mockResolvedValue([{ student_id: "real", first_name: "Testovací", last_name: "Žák" }]);
    mocks.rpc.mockResolvedValue({ data: [{ student_id: "real", work_date: "2026-12-01", hours: 6, status: "submitted", grade: 1 }, { student_id: "preview", work_date: "2026-12-01", hours: 8, status: "submitted" }], error: null });
    const result = await loadLimitedPracticeDiary("A", "2026-12-01", "2026-12-07");
    expect(result.rows.map(r => r.student_id)).toEqual(["real"]);
    expect(result.rows[0].hours).toBe(6);
    expect(Object.keys(result.rows[0])).toEqual(["student_id", "hours", "weeks"]);
    expect(mocks.rpc).toHaveBeenCalledWith("practice_diary_attendance", { p_class: "A", p_from: "2026-12-01", p_to: "2026-12-07" });
    expect(mocks.grid).toHaveBeenCalledWith("A", "2026-12-01", "2026-12-01");
  });
});
