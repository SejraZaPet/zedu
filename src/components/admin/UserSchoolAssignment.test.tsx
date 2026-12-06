import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserSchoolAssignment from "./UserSchoolAssignment";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  toast: vi.fn(),
  updated: vi.fn(),
  result: { data: [{ id: "student-1", school_id: null }] as { id: string; school_id: string | null }[], error: null as null | { message: string } },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table !== "profiles") throw new Error(`Neočekávaná tabulka ${table}`);
      return { update: mocks.update };
    }),
  },
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView = () => {};

const schools = [
  { id: "zatec", name: "SOU a SOŠ, SČMSD, Žatec, s. r. o." },
  { id: "demo", name: "Demo škola Bezli" },
  { id: "praha", name: "ZŠ Testovací, Praha" },
];

const renderAssignment = (schoolId: string | null = null) => render(
  <UserSchoolAssignment
    userId="student-1"
    userName="Testovací žák"
    schoolId={schoolId}
    schools={schools}
    onUpdated={mocks.updated}
  />,
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.result = { data: [{ id: "student-1", school_id: null }], error: null };
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
  mocks.select.mockImplementation(() => Promise.resolve({
    data: mocks.result.data.length
      ? [{ id: "student-1", school_id: mocks.update.mock.calls[0]?.[0]?.school_id ?? null }]
      : [],
    error: mocks.result.error,
  }));
});

afterEach(cleanup);

describe("Potvrzené přiřazení školy uživateli", () => {
  it("po potvrzení změní pouze school_id jednoho profilu", async () => {
    renderAssignment();
    fireEvent.click(screen.getByRole("button", { name: "Změnit/přiřadit školu" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Demo škola Bezli" }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit školu" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit a uložit" }));

    await waitFor(() => expect(mocks.updated).toHaveBeenCalledWith("demo"));
    expect(mocks.update).toHaveBeenCalledWith({ school_id: "demo" });
    expect(mocks.eq).toHaveBeenCalledWith("id", "student-1");
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Škola byla přiřazena" }));
  });

  it("umožní potvrdit odebrání školy hodnotou null", async () => {
    renderAssignment("zatec");
    fireEvent.click(screen.getByRole("button", { name: "Změnit/přiřadit školu" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Bez školy" }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit školu" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit a uložit" }));

    await waitFor(() => expect(mocks.updated).toHaveBeenCalledWith(null));
    expect(mocks.update).toHaveBeenCalledWith({ school_id: null });
  });

  it("prázdná odpověď oprávnění nehlásí uložení", async () => {
    mocks.result = { data: [], error: null };
    renderAssignment();
    fireEvent.click(screen.getByRole("button", { name: "Změnit/přiřadit školu" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Demo škola Bezli" }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit školu" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit a uložit" }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: "Škola nebyla změněna",
      variant: "destructive",
    })));
    expect(mocks.updated).not.toHaveBeenCalled();
  });

  it("nehlásí úspěch, když databáze vrátí jinou školu", async () => {
    mocks.select.mockResolvedValue({ data: [{ id: "student-1", school_id: "zatec" }], error: null });
    renderAssignment();
    fireEvent.click(screen.getByRole("button", { name: "Změnit/přiřadit školu" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Demo škola Bezli" }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit školu" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit a uložit" }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: "Škola nebyla uložena",
      variant: "destructive",
    })));
    expect(mocks.updated).not.toHaveBeenCalled();
  });

  it("zobrazí konkrétní důvod chyby databáze", async () => {
    mocks.result = { data: [], error: { message: "permission denied for table profiles" } };
    renderAssignment();
    fireEvent.click(screen.getByRole("button", { name: "Změnit/přiřadit školu" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Demo škola Bezli" }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit školu" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit a uložit" }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: "Školu se nepodařilo změnit",
      description: "permission denied for table profiles",
      variant: "destructive",
    })));
    expect(mocks.updated).not.toHaveBeenCalled();
  });
});
