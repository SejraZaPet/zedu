import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { PortalStudent, PortalWeek } from "@/lib/practice-portal";

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/practice-portal", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/practice-portal")>();
  return {
    ...actual,
    portalRequest: mocks.request,
    readPortalSession: () => "session",
    savePortalSession: vi.fn(),
  };
});

import PracticeWorkplaceInvitation from "@/pages/PracticeWorkplaceInvitation";

let students: PortalStudent[];
let diaryWeek: PortalWeek;

const student = (): PortalStudent => ({
  id: "student-1",
  name: "Novák Jan",
  first_name: "Jan",
  last_name: "Novák",
  email: "",
  class_name: "Č3.A",
  valid_from: "2026-11-30",
  valid_to: "2026-12-11",
  rezim_rotace: "kazdy",
  pocet_cekajicich_tydnu: 1,
  pocet_vracenych_tydnu: 0,
});

const week = (): PortalWeek => ({
  id: "week-1",
  week_start: "2026-11-30",
  status: "submitted",
  confirmation: null,
  entries: [{
    id: "entry-1",
    work_date: "2026-11-30",
    time_from: "07:00:00",
    time_to: "14:00:00",
    hours: 7,
    description: "Práce na pracovišti",
    absent: false,
  }],
});

const callsFor = (action: string) => mocks.request.mock.calls.filter(call => call[0].action === action);

async function openDiary() {
  fireEvent.click(await screen.findByRole("button", { name: "Otevřít deník" }));
  expect(await screen.findByRole("button", { name: "Zpět na seznam žáků" })).toBeVisible();
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  students = [student()];
  diaryWeek = week();
  window.history.replaceState(null, "", "/praxe/pozvanka");
  mocks.request.mockImplementation(async (body: Record<string, unknown>) => {
    if (body.action === "students") return { ok: true, students };
    if (body.action === "weeks") return { ok: true, weeks: [diaryWeek] };
    if (body.action === "confirm") {
      const confirmation = {
        grade: Number(body.grade),
        not_graded: false,
        evaluation: "",
        responsible_name: String(body.responsibleName),
        confirmed_hours: 7,
        created_at: "2026-12-07T12:00:00Z",
      };
      diaryWeek = { ...diaryWeek, status: "confirmed", confirmation };
      students = students.map(item => ({ ...item, pocet_cekajicich_tydnu: 0 }));
      return { ok: true, confirmation };
    }
    if (body.action === "return") {
      diaryWeek = {
        ...diaryWeek,
        status: "draft",
        confirmation: null,
        return_reason: String(body.reason),
        return_source: "workplace",
        return_resubmitted_at: null,
      };
      students = students.map(item => ({
        ...item,
        pocet_cekajicich_tydnu: 0,
        pocet_vracenych_tydnu: (item.pocet_vracenych_tydnu ?? 0) + 1,
      }));
      return { ok: true, returned: true };
    }
    if (body.action === "edit_day") {
      diaryWeek = {
        ...diaryWeek,
        entries: diaryWeek.entries.map(entry => entry.id === body.entryId ? {
          ...entry,
          time_to: `${String(body.timeTo)}:00`,
          hours: 6,
        } : entry),
      };
      return { ok: true };
    }
    throw new Error(`Neočekávaná akce: ${String(body.action)}`);
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("obnovení seznamu žáků v portálu pracoviště", () => {
  it("po potvrzení obnoví počty na pozadí, zachová detail a po návratu sníží čekající týdny o 1", async () => {
    render(<MemoryRouter><PracticeWorkplaceInvitation /></MemoryRouter>);
    const tab = await screen.findByRole("tab", { name: /Č3\.A/ });
    expect(within(tab).getByLabelText("1 čekajících týdnů")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Týdny čekají na vyřízení/ }));
    await openDiary();

    fireEvent.change(screen.getByLabelText("Jméno potvrzující osoby"), { target: { value: "Jana Nová" } });
    fireEvent.click(within(screen.getByRole("group", { name: "Známka" })).getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "Potvrdit týden" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ano, potvrdit týden" }));

    await waitFor(() => expect(callsFor("students")).toHaveLength(2));
    expect(screen.getByRole("status")).toHaveTextContent("Hodiny a hodnocení byly potvrzeny.");
    expect(screen.getByRole("button", { name: "Zpět na seznam žáků" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Otevřít deník" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Zpět na seznam žáků" }));
    await waitFor(() => expect(callsFor("students")).toHaveLength(3));
    expect(await screen.findByRole("tab", { name: "Č3.A" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText("1 čekajících týdnů")).toBeNull();
    expect(screen.getByRole("button", { name: /Týdny čekají na vyřízení/ })).toHaveTextContent("0");
    expect(screen.getByText(/V tomto filtru nic není/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Zobrazit vše (1)" })).toBeVisible();
  });

  it("po vrácení obnoví seznam na pozadí a po návratu zvýší počet vrácených o 1", async () => {
    render(<MemoryRouter><PracticeWorkplaceInvitation /></MemoryRouter>);
    await openDiary();
    fireEvent.click(screen.getByRole("button", { name: "Vrátit k doplnění" }));
    fireEvent.change(await screen.findByLabelText(/Jméno odpovědné osoby/), { target: { value: "Jana Nová" } });
    fireEvent.change(screen.getByLabelText(/Důvod vrácení/), { target: { value: "Doplňte popis činnosti." } });
    fireEvent.click(screen.getByRole("button", { name: "Vrátit s důvodem" }));

    await waitFor(() => expect(callsFor("students")).toHaveLength(2));
    expect(screen.getByRole("status")).toHaveTextContent("Týden byl vrácen žákovi k doplnění.");
    expect(screen.getByRole("button", { name: "Zpět na seznam žáků" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Zpět na seznam žáků" }));
    await waitFor(() => expect(callsFor("students")).toHaveLength(3));
    const returned = await screen.findByRole("button", { name: /Vráceno k doplnění/ });
    expect(returned).toHaveTextContent("1");
    fireEvent.click(returned);
    expect(screen.getByRole("button", { name: "Otevřít deník" })).toBeVisible();
  });

  it("po úpravě dne obnoví seznam bez zavření týdne a ztráty hlášky", async () => {
    render(<MemoryRouter><PracticeWorkplaceInvitation /></MemoryRouter>);
    await openDiary();
    fireEvent.click(screen.getByRole("button", { name: "Upravit čas / nepřítomnost" }));
    fireEvent.change(await screen.findByLabelText("Do"), { target: { value: "13:00" } });
    fireEvent.change(screen.getByLabelText("Jméno osoby, která úpravu provádí"), { target: { value: "Jana Nová" } });
    fireEvent.click(screen.getByRole("button", { name: "Uložit úpravu" }));

    await waitFor(() => expect(callsFor("students")).toHaveLength(2));
    expect(screen.getByRole("status")).toHaveTextContent("Úprava dne byla uložena.");
    expect(screen.getByText(/07:00 – 13:00/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Zpět na seznam žáků" })).toBeVisible();
  });
});
