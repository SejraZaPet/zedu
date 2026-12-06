import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserDetailDialog from "./UserDetailDialog";

const mocks = vi.hoisted(() => ({ isAdmin: false }));
vi.mock("@/hooks/useStaffPermissions", () => ({
  useStaffPermissions: () => ({ isAdmin: mocks.isAdmin, can: () => false }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn(async () => ({ data: null, error: null })) } },
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/admin/UserSchoolAssignment", () => ({ default: () => <div data-testid="school-assignment" /> }));
vi.mock("@/components/admin/UserStaffRoleSection", () => ({ default: () => null }));

const user = {
  id: "student-1",
  first_name: "Testovací",
  last_name: "Žák",
  email: "zak@example.test",
  school: "",
  school_id: null,
  field_of_study: "",
  year: null,
  status: "approved",
  created_at: "2026-01-01T00:00:00Z",
  role: "user",
};

beforeEach(() => { mocks.isAdmin = false; });
afterEach(cleanup);

describe("Oprávnění změny školy v detailu uživatele", () => {
  it("žák má akci dostupnou pouze globálnímu administrátorovi", () => {
    const { rerender } = render(
      <UserDetailDialog user={user} open onOpenChange={() => {}} onUpdated={() => {}} schools={[]} />,
    );
    expect(screen.queryByTestId("school-assignment")).not.toBeInTheDocument();

    mocks.isAdmin = true;
    rerender(<UserDetailDialog user={user} open onOpenChange={() => {}} onUpdated={() => {}} schools={[]} />);
    expect(screen.getByTestId("school-assignment")).toBeInTheDocument();
  });
});
