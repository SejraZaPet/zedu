import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SchoolCombobox from "./SchoolCombobox";
import type { SchoolOption } from "@/lib/user-school";

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView = () => {};

const schools: SchoolOption[] = [
  { id: "zatec", name: "SOU a SOŠ, SČMSD, Žatec, s. r. o." },
  { id: "demo", name: "Demo škola Bezli" },
  { id: "praha", name: "ZŠ Testovací, Praha" },
];

function Host() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <SchoolCombobox schools={schools} value={value} onValueChange={(schoolId) => setValue(schoolId)} />
      <output aria-label="Vybraná škola">{value ?? "Bez školy"}</output>
    </>
  );
}

afterEach(cleanup);

describe("Sdílený výběr školy", () => {
  it("nabídne všechny školy včetně demo a hledá bez diakritiky", () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    expect(screen.getAllByRole("option")).toHaveLength(4);

    fireEvent.change(screen.getByRole("combobox", { name: "Hledat školu" }), { target: { value: "ZATEC" } });
    expect(screen.getByRole("option", { name: /SOU a SOŠ/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Demo škola/ })).not.toBeInTheDocument();
  });

  it("vrací null pro volbu Bez školy a ID konkrétní školy při výběru", () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Demo škola Bezli" }));
    expect(screen.getByLabelText("Vybraná škola")).toHaveTextContent("demo");

    fireEvent.click(screen.getByRole("combobox", { name: "Výběr školy" }));
    fireEvent.click(screen.getByRole("option", { name: "Bez školy" }));
    expect(screen.getByLabelText("Vybraná škola")).toHaveTextContent("Bez školy");
  });
});
