import { matchesSearch } from "@/lib/picker-search";

export interface SchoolOption {
  id: string;
  name: string;
}

const schoolCollator = new Intl.Collator("cs", { sensitivity: "base" });

/** Všechny školy zůstávají v nabídce; hledání pouze filtruje jejich zobrazení. */
export function filterSchoolOptions(schools: SchoolOption[], query: string): SchoolOption[] {
  return schools
    .filter((school) => matchesSearch(query, school.name))
    .slice()
    .sort((a, b) => schoolCollator.compare(a.name, b.name) || a.id.localeCompare(b.id));
}
