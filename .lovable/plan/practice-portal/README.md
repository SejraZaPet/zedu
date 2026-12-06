# Server portálu – stav 6. 12. 2026

- Původní `schema.sql` byl aktivován jako 0124; následná oprava 0126 čte first_name/last_name místo neexistujícího full_name. Původní návrh ponechán pro dohledatelnost, neopakovat jeho aplikaci. Výsledek a skutečné testy: `../practice-activation/result.md`.
- Serverové zdroje a Deno testy byly přesunuty do `supabase/functions/practice-workplace-portal` v d42f63e9 podle schválené aktivace. Ruční deploy ani publikace aplikace neproběhly; skutečný endpoint v tomto běhu opakovaně vracel 404.
- Cílová funkce `practice-workplace-portal` má explicitní `verify_jwt=false` v config.toml; školní operace samy ověřují JWT a existující `practice_employer_site`. Veřejné operace ověřují HMAC relace a service-only RPC.
- Přítomnost `PRACTICE_PORTAL_PEPPER` ověřena pouze seznamem názvů Secrets; hodnota nebyla čtena. Všech devět operací bez klíče stále testováno na bezpečné odmítnutí bez DB volání. Skutečný PIN průchod čeká dostupný server.
- Sedm nových objektů: šest tabulek + `practice_portal_command`. Bez anon/authenticated práv, RLS zapnuto bez přímých klientských politik. Síťový limit 30 veřejných pokusů/minutu navíc k pěti chybným PINům.
- Existující objekty, které zůstávají beze změny: `practice_workplace_invitations`, `prepare_practice_workplace_invitation`, `practice_diary_weeks`, `practice_diary_week_validate`, `practice_week_reviews`, `practice_week_review_validate`, fronta hodnocení a dosavadní PDF/žákovské čtečky. Nová potvrzení se do nich zatím nepromítají. Jejich propojení není součástí tohoto kroku.
- E-maily, přílohy, vrácení týdne a opravy známek nejsou součástí kroku 1. Potvrzení je v nové evidenci jednorázové a zamčené.
