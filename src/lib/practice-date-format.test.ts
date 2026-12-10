import { describe, it, expect } from "vitest";
import { czDate } from "./practice-date-format";
describe("czDate", () => {
  it("formats ISO dates in Czech", () => { expect(czDate("2026-12-07")).toBe("7. 12. 2026"); expect(czDate("2026-01-30T10:00:00Z")).toBe("30. 1. 2026"); });
  it("keeps empty values", () => { expect(czDate(null)).toBeNull(); expect(czDate("bez konce")).toBe("bez konce"); });
});
