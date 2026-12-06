export type StudentNameLike = {
  id?: string | null;
  student_id?: string | null;
  studentId?: string | null;
  user_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  display_name?: string | null;
  email?: string | null;
};

export type StudentNameParts = {
  first_name: string;
  last_name: string;
  email: string;
};

const clean = (value: unknown) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
const collator = new Intl.Collator("cs", { usage: "sort", sensitivity: "base" });

/**
 * Reads structured profile names. Legacy first-name-first display strings are
 * supported only as a compatibility fallback for existing RPC responses.
 */
export function studentNameParts(student: StudentNameLike): StudentNameParts {
  const explicitFirst = clean(student.first_name ?? student.firstName);
  const explicitLast = clean(student.last_name ?? student.lastName);
  const email = clean(student.email);
  if (explicitFirst || explicitLast) return { first_name: explicitFirst, last_name: explicitLast, email };

  const legacy = clean(student.display_name ?? student.name);
  const words = legacy ? legacy.split(" ") : [];
  return {
    first_name: words.length > 1 ? words.slice(0, -1).join(" ") : "",
    last_name: words.length > 1 ? words.at(-1) ?? "" : "",
    email,
  };
}

/** Displays a student as “Příjmení Jméno”; missing surnames use e-mail/“Žák”. */
export function formatStudentName(student: StudentNameLike): string {
  const { first_name, last_name, email } = studentNameParts(student);
  if (!last_name) return email || "Žák";
  return [last_name, first_name].filter(Boolean).join(" ");
}

/** Collation key; compare it with the shared Czech collator, not plain < or >. */
export function studentSortKey(student: StudentNameLike): string {
  const { first_name, last_name, email } = studentNameParts(student);
  return [last_name, first_name, email].join("\u0000");
}

const studentId = (student: StudentNameLike) => clean(student.student_id ?? student.studentId ?? student.user_id ?? student.id);

/** Czech surname-first ordering, then first name, e-mail and a deterministic ID tie. */
export function compareStudents(a: StudentNameLike, b: StudentNameLike): number {
  const aParts = studentNameParts(a);
  const bParts = studentNameParts(b);
  if (!aParts.last_name || !bParts.last_name) {
    if (aParts.last_name) return -1;
    if (bParts.last_name) return 1;
    if (!!aParts.email !== !!bParts.email) return aParts.email ? -1 : 1;
  }
  return collator.compare(studentSortKey(a), studentSortKey(b)) || collator.compare(studentId(a), studentId(b));
}

/** Keeps structured fields for later sorting while replacing the display label. */
export function normalizeStudentName<T extends StudentNameLike>(student: T): T & StudentNameParts & { name: string } {
  return { ...student, ...studentNameParts(student), name: formatStudentName(student) };
}
