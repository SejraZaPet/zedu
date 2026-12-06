import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Entry, SaveDiaryDay } from "@/components/practice/PracticeDayEditor";

Object.defineProperty(URL, "createObjectURL", { writable: true, value: vi.fn(() => `blob:photo-${Math.random()}`) });
Object.defineProperty(URL, "revokeObjectURL", { writable: true, value: vi.fn() });

const mocks = vi.hoisted(() => ({ order: vi.fn(), invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ order: mocks.order }) }) }),
    functions: { invoke: mocks.invoke },
  },
}));

import PracticeDayEditor from "@/components/practice/PracticeDayEditor";

const entry: Entry = {
  id: "entry-1", week_id: "week-1", student_id: "student-1", work_date: "2026-11-30",
  time_from: "07:00:00", time_to: "15:00:00", hours: 7.5, description: "Uloženo",
  minor_declared: true, absent: false, created_at: "2026-11-30T15:00:00Z", updated_at: "2026-11-30T15:00:00Z",
};
const attachment = (id: string) => ({
  id, entry_id: entry.id, uploaded_by: entry.student_id, object_key: `${entry.id}/${id}`,
  mime_type: "image/jpeg", byte_size: 100, created_at: "2026-11-30T15:01:00Z",
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("editor dne žáka", () => {
  it("počítá dvě uložené fotky do limitu a předá jejich počet uložení", async () => {
    mocks.order.mockResolvedValue({ data: [attachment("a"), attachment("b")], error: null });
    mocks.invoke.mockResolvedValue({ data: { url: "data:image/jpeg;base64,", error: null } });
    const onSave = vi.fn<SaveDiaryDay>().mockResolvedValue(false);
    const { container } = render(<PracticeDayEditor date={entry.work_date} entry={entry} entries={[entry]} editable busy={false} photosAvailable defaults={{ from: "07:00", to: "15:00" }} onSave={onSave} />);
    const photoButton = await screen.findByRole("button", { name: "+ Fotka (max. 3)" });
    await waitFor(() => expect(photoButton).not.toBeDisabled());
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("Chybí výběr fotky");
    fireEvent.change(input, { target: { files: [new File(["photo"], "photo.jpg", { type: "image/jpeg" })] } });
    expect(photoButton).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Uložit den" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].existingCount).toBe(2);
    expect(onSave.mock.calls[0][0].photos).toHaveLength(1);
  });

  it("nepřítomnost skryje čas a fotky a uloží shodné časy", async () => {
    const onSave = vi.fn<SaveDiaryDay>().mockResolvedValue(true);
    render(<PracticeDayEditor date="2026-12-01" entry={null} entries={[]} editable busy={false} photosAvailable={false} defaults={{ from: "07:00", to: "15:00" }} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Nebyl(a) jsem na praxi" }));
    expect(screen.queryByLabelText("Od")).toBeNull();
    expect(screen.queryByLabelText("Do")).toBeNull();
    fireEvent.change(screen.getByLabelText("Důvod (nepovinné)"), { target: { value: "Nemoc" } });
    fireEvent.click(screen.getByRole("button", { name: "Uložit den" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toMatchObject({ absent: true, from: "00:00", to: "00:00", description: "Nemoc", photos: [] });
  });

  it("uložené fotky zablokují přepnutí na nepřítomnost", async () => {
    mocks.order.mockResolvedValue({ data: [attachment("a")], error: null });
    const onSave = vi.fn<SaveDiaryDay>().mockResolvedValue(true);
    render(<PracticeDayEditor date={entry.work_date} entry={entry} entries={[entry]} editable busy={false} photosAvailable defaults={{ from: "07:00", to: "15:00" }} onSave={onSave} />);
    await screen.findByRole("button", { name: "+ Fotka (max. 3)" });
    fireEvent.click(screen.getByRole("button", { name: "Nebyl(a) jsem na praxi" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nejdřív odeber fotky dne.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("věk ani osmihodinové upozornění nezobrazí a změnu textu označí jako neuloženou", async () => {
    const onDirty = vi.fn();
    render(<PracticeDayEditor date="2026-12-01" entry={null} entries={[entry]} editable busy={false} photosAvailable={false} defaults={{ from: "07:00", to: "15:00" }} onSave={vi.fn<SaveDiaryDay>()} onDirtyChange={onDirty} />);
    expect(screen.queryByLabelText("Je mi méně než 18 let")).toBeNull();
    expect(screen.queryByText(/přesahuješ 8 hodin/)).toBeNull();
    await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(false));
    fireEvent.change(screen.getByLabelText("Co jsi dnes dělal(a)?"), { target: { value: "Neuložený text" } });
    await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(true));
    expect(screen.getByText("Neuložené změny")).toBeVisible();
  });
  it("obnoví rozepsaný koncept a po uložení ho smaže", async () => {
    const key = "practice-diary-draft:student-1:2026-12-02:new";
    localStorage.setItem(key, JSON.stringify({ from: "08:00", to: "12:00", description: "Rozepsáno", absent: false }));
    const onSave = vi.fn<SaveDiaryDay>().mockResolvedValue(true);
    render(<PracticeDayEditor date="2026-12-02" entry={null} entries={[]} editable busy={false} photosAvailable={false} defaults={{ from: "07:00", to: "15:00" }} onSave={onSave} draftKey={key} />);
    expect(screen.getByLabelText("Co jsi dnes dělal(a)?")).toHaveValue("Rozepsáno");
    fireEvent.change(screen.getByLabelText("Co jsi dnes dělal(a)?"), { target: { value: "Rozepsáno víc" } });
    expect(JSON.parse(localStorage.getItem(key) ?? "{}").description).toBe("Rozepsáno víc");
    fireEvent.click(screen.getByRole("button", { name: "Uložit den" }));
    await waitFor(() => expect(localStorage.getItem(key)).toBeNull());
  });

  it("chybu uložení ukáže přímo u dne", () => {
    render(<PracticeDayEditor date="2026-12-03" entry={null} entries={[]} editable busy={false} photosAvailable={false} defaults={{ from: "07:00", to: "15:00" }} onSave={vi.fn<SaveDiaryDay>()} saveError="Časy zápisů se překrývají." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Časy zápisů se překrývají.");
  });
});
