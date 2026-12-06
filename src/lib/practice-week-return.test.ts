import { expect, it } from "vitest";
import { practiceReviewInvalidated, validateWeekReturnReason } from "./practice-week-return";
it("vrácení vyžaduje vyplněný důvod v mezích",()=>{expect(validateWeekReturnReason("  Chybí úterý.  ")).toBe("Chybí úterý.");for(const value of ["","   ",`x${"a".repeat(2000)}`])expect(()=>validateWeekReturnReason(value)).toThrow();expect(validateWeekReturnReason("a".repeat(2000))).toHaveLength(2000);});
it("hodnocení před vrácením je neplatné, novější zůstává platné",()=>{expect(practiceReviewInvalidated("2026-12-05T10:00:00Z","2026-12-06T10:00:00Z")).toBe(true);expect(practiceReviewInvalidated("2026-12-07T10:00:00Z","2026-12-06T10:00:00Z")).toBe(false);expect(practiceReviewInvalidated("2026-12-07T10:00:00Z",null)).toBe(false);});
