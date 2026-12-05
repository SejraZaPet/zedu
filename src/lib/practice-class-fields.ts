import { isPracticeField, type PracticeField } from "./practice-permissions";

/** Rozdíl mezi uloženými a zaškrtnutými obory třídy (bez duplicit). */
export function classFieldDiff(current: readonly string[], desired: readonly string[]) {
  const want = [...new Set(desired)].filter(isPracticeField);
  const have = [...new Set(current)].filter(isPracticeField);
  return {
    add: want.filter((f) => !have.includes(f)) as PracticeField[],
    remove: have.filter((f) => !want.includes(f)) as PracticeField[],
  };
}

export interface ClassFieldLinks {
  /** Období, výjimky, turnusy, přiřazení nebo týdny deníku navázané na třídu. */
  classDataCount: number;
  /** Obory pracovišť, na která jsou žáci třídy přiřazeni (i historicky). */
  placementWorkplaceFields: readonly (readonly string[])[];
}

/** Vrátí důvod, proč obor nelze odebrat, nebo null. */
export function fieldRemovalBlocker(field: string, remaining: readonly string[], links: ClassFieldLinks): string | null {
  if (links.placementWorkplaceFields.some((fs) => fs.includes(field)))
    return "K oboru existují přiřazení žáků na pracoviště tohoto oboru.";
  if (remaining.length === 0 && links.classDataCount > 0)
    return "Třída má navázaná období, turnusy nebo zápisy deníku, proto musí mít aspoň jeden obor.";
  return null;
}

/** Seskupí řádky class_practice_fields na class_id → obory. */
export function groupClassFields(rows: readonly { class_id: string; field_key: string }[]) {
  const out: Record<string, PracticeField[]> = {};
  for (const r of rows) {
    if (!isPracticeField(r.field_key)) continue;
    const list = (out[r.class_id] ??= []);
    if (!list.includes(r.field_key)) list.push(r.field_key);
  }
  return out;
}
