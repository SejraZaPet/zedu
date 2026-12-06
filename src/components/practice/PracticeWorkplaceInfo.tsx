import { practiceContactLink, type PracticeWorkplaceInfo } from "@/lib/practice-workplace-info";

export function PracticeContactLink({ contact }: { contact: string }) {
  const link = practiceContactLink(contact);
  return link ? <a className="inline-flex min-h-11 items-center break-all text-primary underline" href={link.href}>{contact}</a> : <span className="break-words">{contact}</span>;
}

export function PracticeAbsenceContact({ name, contact }: { name: string; contact: string }) {
  return <p className="text-sm text-muted-foreground">Nemůžeš dorazit? Dej vědět: <strong>{name}</strong> · <PracticeContactLink contact={contact} /></p>;
}

export default function PracticeWorkplaceInfoCard({ info }: { info: PracticeWorkplaceInfo }) {
  return <section className="practice-card mb-5" aria-labelledby="my-practice-workplace">
    <p className="practice-eyebrow">Moje pracoviště</p>
    <h2 id="my-practice-workplace" className="practice-section-title">{info.workplace_name}</h2>
    {info.company_name && info.company_name !== info.workplace_name && <p className="mt-1 text-sm text-muted-foreground">{info.company_name}</p>}
    <p className="mt-3 text-muted-foreground">{info.workplace_address || "Adresa není vyplněna"}</p>
    <div className="mt-4 border-t border-border pt-4">
      <h3 className="text-sm font-bold">Koho kontaktovat, když nemůžeš dorazit</h3>
      {info.contact_name && info.contact ? <p className="mt-2 flex flex-wrap items-center gap-x-2">{info.contact_name} · <PracticeContactLink contact={info.contact} /></p> : <p className="mt-2 text-sm text-muted-foreground">Škola zatím neuvedla odpovědnou osobu. Obrať se na Vedoucího OV.</p>}
    </div>
  </section>;
}
