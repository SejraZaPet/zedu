/** Display-only Czech date ("7. 12. 2026") for ISO dates (YYYY-MM-DD…); other values pass through unchanged. */
export function czDate<T extends string | null | undefined>(value: T): T | string {
  if (typeof value !== "string") return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : value;
}
