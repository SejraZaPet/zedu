import test from "node:test";
import assert from "node:assert/strict";
import { currentWorkplaceContact, practiceContactLink, type WorkplaceContactRow } from "./practice-workplace-info.ts";

const contact = (patch: Partial<WorkplaceContactRow>): WorkplaceContactRow => ({ id: "1", workplace_id: "w1", name: "Odpovědná osoba", contact: "+420 111 222 333", valid_from: "2026-01-01", valid_to: null, created_at: "2026-01-01T08:00:00Z", ...patch });

test("kontakt detekuje telefon, e-mail a nechá ostatní jako prostý text", () => {
  assert.deepEqual(practiceContactLink("+420 111 222 333"), { href: "tel:+420111222333", kind: "tel" });
  assert.deepEqual(practiceContactLink("odpovedna@skola.cz"), { href: "mailto:odpovedna%40skola.cz", kind: "email" });
  assert.equal(practiceContactLink("vrátnice, 2. patro"), null);
  assert.equal(practiceContactLink("javascript:alert(1)"), null);
});

test("aktuální kontakt vybere nejnovější platný záznam jen daného pracoviště", () => {
  const rows = [
    contact({ id: "expired", valid_to: "2026-11-30" }),
    contact({ id: "old", valid_from: "2026-01-01" }),
    contact({ id: "same-older", valid_from: "2026-12-01", created_at: "2026-12-01T08:00:00Z" }),
    contact({ id: "same-newer", valid_from: "2026-12-01", created_at: "2026-12-01T09:00:00Z" }),
    contact({ id: "future", valid_from: "2027-01-01" }),
    contact({ id: "other", workplace_id: "w2", valid_from: "2026-12-02" }),
  ];
  assert.equal(currentWorkplaceContact(rows, "w1", "2026-12-06")?.id, "same-newer");
  assert.equal(currentWorkplaceContact(rows, "w1", "2026-01-15")?.id, "old");
});
