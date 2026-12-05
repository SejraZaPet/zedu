# Serverový zdroj bez nasazení

- Původní `schema.sql` byl aktivován jako 0124; následná oprava 0126 čte first_name/last_name místo neexistujícího full_name. Původní návrh ponechán pro dohledatelnost, neopakovat jeho aplikaci. Výsledek a skutečné testy: `../practice-activation/result.md`.
- `server/` obsahuje kompletní vstup funkce a její lokální pomocné soubory. Není ve `supabase/functions`, aby zákaz nasazení nebyl porušen automatickým nasazením.
- Budoucí cílová funkce `practice-workplace-portal` používá výchozí `verify_jwt=false`; školní operace samy ověřují JWT a existující `practice_employer_site`. Veřejné operace ověřují HMAC relace a service-only RPC.
- Server stále čeká `PRACTICE_PORTAL_PEPPER`, který zadává Tyna v editoru. Bez něj se neaktivuje; všech devět operací bez klíče testováno na bezpečné odmítnutí bez DB volání.
- Sedm nových objektů: šest tabulek + `practice_portal_command`. Bez anon/authenticated práv, RLS zapnuto bez přímých klientských politik. Síťový limit 30 veřejných pokusů/minutu navíc k pěti chybným PINům.
- Existující objekty, které zůstávají beze změny: `practice_workplace_invitations`, `prepare_practice_workplace_invitation`, `practice_diary_weeks`, `practice_diary_week_validate`, `practice_week_reviews`, `practice_week_review_validate`, fronta hodnocení a dosavadní PDF/žákovské čtečky. Nová potvrzení se do nich zatím nepromítají. Jejich propojení není součástí tohoto kroku.
- E-maily, přílohy, vrácení týdne a opravy známek nejsou součástí kroku 1. Potvrzení je v nové evidenci jednorázové a zamčené.
