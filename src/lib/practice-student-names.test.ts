// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const inProfiles = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(() => ({ select: vi.fn(() => ({ in: inProfiles })) })) },
}));

import { loadPracticeRoster, practiceRosterNameMap } from "./practice-student-names";

describe("jména z profilů pro deník", () => {
  beforeEach(() => inProfiles.mockReset());

  it("použije strukturovaná příjmení profilů a seřadí je česky", async () => {
    inProfiles.mockResolvedValue({ data: [
      { id: "d", first_name: "Adam", last_name: "Dvořák", email: null },
      { id: "ch", first_name: "Jan", last_name: "Chalupa", email: null },
      { id: "c", first_name: "Jan", last_name: "Čapek", email: null },
      { id: "h", first_name: "Petr", last_name: "Hrubý", email: null },
    ], error: null });
    const roster = await loadPracticeRoster([
      { student_id: "ch", display_name: "Chalupa Jan" },
      { student_id: "d", display_name: "Dvořák Adam" },
      { student_id: "h", display_name: "Hrubý Petr" },
      { student_id: "c", display_name: "Čapek Jan" },
    ]);
    expect(roster.map(row => row.name)).toEqual(["Čapek Jan", "Dvořák Adam", "Hrubý Petr", "Chalupa Jan"]);
    expect(practiceRosterNameMap(roster)).toEqual({ c: "Čapek Jan", d: "Dvořák Adam", h: "Hrubý Petr", ch: "Chalupa Jan" });
  });

  it("zachová starý výstup jako nouzový fallback", async () => {
    inProfiles.mockResolvedValue({ data: [], error: null });
    const roster = await loadPracticeRoster([{ student_id: "s", display_name: "Jan Čapek" }]);
    expect(roster[0].name).toBe("Čapek Jan");
  });

  it("nepokračuje s neúplnými jmény po chybě profilů", async () => {
    inProfiles.mockResolvedValue({ data: null, error: { message: "denied" } });
    await expect(loadPracticeRoster([{ student_id: "s", display_name: "Jan Čapek" }])).rejects.toThrow("Jména žáků se nepodařilo načíst.");
  });
});
