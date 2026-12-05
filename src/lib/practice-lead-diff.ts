import {
  dateRangeValid,
  isPracticeField,
  type PracticeField,
} from "./practice-permissions";
export interface LeadRole {
  id: string;
  user_id: string;
  role_kind: string;
  field_key: string | null;
  valid_from: string;
  valid_to: string | null;
}
export function leadFields(
  rows: readonly LeadRole[],
  teacher: string,
  day: string,
) {
  return [
    ...new Set(
      rows
        .filter(
          (r) =>
            r.user_id === teacher &&
            r.role_kind === "practice_lead" &&
            r.valid_from <= day &&
            (!r.valid_to || r.valid_to >= day),
        )
        .map((r) => r.field_key)
        .filter(isPracticeField),
    ),
  ];
}
export function leadDiff(
  rows: readonly LeadRole[],
  teacher: string,
  selected: readonly string[],
  today: string,
  from: string,
) {
  if (
    !dateRangeValid(from, null) ||
    !dateRangeValid(today, null) ||
    selected.some((f) => !isPracticeField(f))
  )
    throw new Error("Vyberte platné obory a datum.");
  const desired = [...new Set(selected)] as PracticeField[];
  const relevant = rows.filter(
    (r) =>
      r.user_id === teacher &&
      r.role_kind === "practice_lead" &&
      (!r.valid_to || r.valid_to >= today),
  );
  if (
    relevant.some(
      (r) =>
        r.valid_to !== null &&
        r.field_key &&
        !desired.includes(r.field_key as PracticeField),
    )
  )
    throw new Error(
      "Obor již má stanovený konec platnosti. Jeho datum nelze znovu změnit; platnost skončí uvedeného dne.",
    );
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const yesterday = previous.toISOString().slice(0, 10);
  const remove = relevant.filter(
    (r) =>
      r.valid_to === null &&
      r.field_key &&
      !desired.includes(r.field_key as PracticeField),
  );
  if (remove.some((r) => r.valid_from > today))
    throw new Error(
      "Budoucí přiřazení ukončete samostatně v historii; nelze mu nastavit konec před začátkem.",
    );
  return {
    add: desired.filter((f) => !relevant.some((r) => r.field_key === f)),
    end: remove.map((r) => ({
      id: r.id,
      field_key: r.field_key,
      valid_to: r.valid_from > yesterday ? today : yesterday,
    })),
  };
}
