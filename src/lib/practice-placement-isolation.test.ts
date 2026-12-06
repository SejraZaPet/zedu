// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Check the latest checked-in definition, not an obsolete migration or a snapshot.
const migrations = readdirSync("drizzle/migrations")
  .filter(name => /^\d+.*\.sql$/.test(name)).sort();
const definitions = new Map<string, string>();
for (const file of migrations) {
  const sql = readFileSync(`drizzle/migrations/${file}`, "utf8");
  for (const match of sql.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.(\w+)\([\s\S]*?\bAS\s+\$(\w*)\$([\s\S]*?)\$\2\$/gi)) {
    definitions.set(match[1], match[3]);
  }
}
const functions = ["practice_end_workplace_student", "practice_move_students"];
const protectedTables = ["class_practice_periods", "student_practice_overrides", "practice_rotation_presets", "practice_rotation_exceptions"];

describe("workplace actions preserve class and individual practice settings", () => {
  for (const name of functions) {
    it.each(protectedTables)(`${name} never writes to %s`, table => {
      const body = definitions.get(name);
      expect(body, `missing definition of ${name}`).toBeTypeOf("string");
      expect(body).not.toMatch(new RegExp(`\\b(?:UPDATE|INSERT\\s+INTO|DELETE\\s+FROM|TRUNCATE(?:\\s+TABLE)?)\\s+(?:public\\.)?${table}\\b`, "i"));
    });
    it(`${name} writes only placements`, () => {
      const body = definitions.get(name) ?? "";
      const targets = [...body.matchAll(/\b(?:UPDATE|INSERT\s+INTO|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+public\.(\w+)/gi)].map(match => match[1]);
      expect(targets.length).toBeGreaterThan(0);
      expect([...new Set(targets)]).toEqual(["practice_placements"]);
    });
  }
  it.each(["practice_rotation_validate", "practice_class_field_link_guard"])("%s validates without writing other rows", name => {
    const body = definitions.get(name);
    expect(body).toBeTypeOf("string");
    expect(body).not.toMatch(/\b(?:UPDATE|INSERT\s+INTO|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+public\.\w+/i);
  });
});