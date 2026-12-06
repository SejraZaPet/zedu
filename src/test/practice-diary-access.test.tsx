import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { emptyPracticeAccess } from "@/lib/practice-permissions";
const mocks = vi.hoisted(() => ({ role: "teacher", state: { access: { managed_class_ids: ["A"], attendance_class_ids: [], leadership_school_ids: [], lead_field_keys: [], student_class_ids: [] }, periods: [{ class_id: "A", valid_from: "2020-01-01", valid_to: null }], loading: false, error: null as string | null, reload: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ role: mocks.role }) }));
vi.mock("@/hooks/usePracticeAccess", () => ({ usePracticeAccess: () => mocks.state }));
vi.mock("@/lib/practice-data", () => ({ loadPracticeReviewQueue: vi.fn(async () => []) }));
import PracticeDiaryTile from "@/components/dashboard/PracticeDiaryTile";
afterEach(() => { cleanup(); mocks.role = "teacher"; mocks.state.access = { ...emptyPracticeAccess(), managed_class_ids: ["A"] }; mocks.state.loading = false; mocks.state.error = null; });
describe("Digitální deník – viditelnost z oprávnění serveru", () => {
  it("učitel s oprávněním a aktivním obdobím může otevřít deník", () => {
    render(<MemoryRouter><PracticeDiaryTile /></MemoryRouter>);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/ucitel/digitalni-denik");
  });
  it.each(["user", "rodic"])("%s nemá vstup do deníku", role => {
    mocks.role = role;
    render(<MemoryRouter><PracticeDiaryTile /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("prázdné demo oprávnění nemá vstup", () => {
    mocks.state.access = emptyPracticeAccess();
    render(<MemoryRouter><PracticeDiaryTile /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("při neověřeném načítání nebo chybě se oprávnění nepředpokládá", () => {
    mocks.state.loading = true;
    const { rerender } = render(<MemoryRouter><PracticeDiaryTile /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
    mocks.state.loading = false; mocks.state.error = "Chyba načtení oprávnění";
    rerender(<MemoryRouter><PracticeDiaryTile /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeEnabled();
  });
});