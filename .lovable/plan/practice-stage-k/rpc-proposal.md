# Etapa K – čtecí RPC pracoviště žáka

Přidává se pouze `public.my_practice_workplace_info(p_class uuid DEFAULT NULL)`:

- SECURITY DEFINER, STABLE, `SET search_path = public`; žádná změna RLS ani tabulek a žádný zápis.
- Vyžaduje přihlášeného nedemo žáka, členství ve třídě, aktivní modul a aktivní praxi podle `practice_rotation_member` a `practice_student_active`.
- Vybere vlastní neukončené přiřazení platné k datu v Europe/Prague, volitelně omezené třídou. Vrací název/adresu pracoviště, název firmy, jeden aktuálně platný kontakt a platnost přiřazení.
- Kontakt vybírá z `practice_workplace_contacts` podle `valid_from DESC, created_at DESC, id DESC`; nevrací ostatní kontakty, smlouvy, pozvánky, interní poznámky ani cizí žáky.
- EXECUTE se odebere `public` a `anon` a přidělí pouze `authenticated` a `service_role`.

UI nepřidává žádná práva. Kontakt se pouze zobrazí a jednoduchá detekce vytvoří `tel:`/`mailto:` odkaz; nic se automaticky neodesílá.
