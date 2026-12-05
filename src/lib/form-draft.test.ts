// @vitest-environment node
import { describe, it, expect, beforeEach } from "vitest";
import { readFormDraft, writeFormDraft, clearFormDraft } from "./form-draft";
const store = new Map<string, string>();
(globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() };
describe("form drafts survive remount", () => {
  beforeEach(() => sessionStorage.clear());
  it("restores typed values after the component is recreated", () => {
    writeFormDraft("employer-workplace:s1", { draft: { name: "Hotel Zlatý" }, companyId: "new" });
    expect(readFormDraft<{ draft: { name: string } }>("employer-workplace:s1")?.draft.name).toBe("Hotel Zlatý");
  });
  it("clears after save or cancel", () => {
    writeFormDraft("employer-csv:s1", "Firma;IČO");
    clearFormDraft("employer-csv:s1");
    expect(readFormDraft("employer-csv:s1")).toBeNull();
  });
  it("is scoped per school", () => {
    writeFormDraft("employer-csv:s1", "a");
    expect(readFormDraft("employer-csv:s2")).toBeNull();
  });
});
