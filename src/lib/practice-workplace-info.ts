export type PracticeWorkplaceInfo = {
  workplace_name: string;
  workplace_address: string;
  company_name: string;
  contact_name: string | null;
  contact: string | null;
  valid_from: string;
  valid_to: string;
};

export type WorkplaceContactRow = {
  workplace_id: string;
  name: string;
  contact: string;
  valid_from: string;
  valid_to: string | null;
  created_at: string;
  id: string;
};

export function practiceContactLink(value: string): { href: string; kind: "tel" | "email" } | null {
  const contact = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return { href: `mailto:${encodeURIComponent(contact)}`, kind: "email" };
  const phone = contact.replace(/[\s().-]/g, "");
  if (/^\+?\d{7,15}$/.test(phone)) return { href: `tel:${phone}`, kind: "tel" };
  return null;
}

export function currentWorkplaceContact<T extends WorkplaceContactRow>(contacts: readonly T[], workplaceId: string, day: string): T | undefined {
  return contacts.filter(contact => contact.workplace_id === workplaceId && contact.valid_from <= day && (!contact.valid_to || contact.valid_to >= day))
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))[0];
}
