# Aktivace deníku – výsledek 5. 12. 2026

## Aplikováno proti skutečné Lovable Cloud databázi

| Migrace | Výsledek |
|---|---|
| `0124_activate_practice_portal` | Šest service-only tabulek + atomická `practice_portal_command`. RLS zapnuté. |
| `0125_activate_practice_workplace_students` | Nové `practice_workplace_student_access`, `practice_workplace_student_data`, `practice_assign_students_to_workplace`. |
| `0126_fix_new_practice_portal_student_names` | Oprava právě vytvořené funkce 0124: skutečné profily mají first_name/last_name, nikoli full_name. Ostatní tělo a práva zachována. |

Kontakty již byly aplikovány jako `0123_practice_dual_contacts`; obory jako `0119_student_practice_fields` + `0120_student_practice_fields_grants`. Nebyly znovu vytvářeny ani měněny; katalog a jejich práva byly ověřeny.

## Kontrola rozsahu SQL před spuštěním

- 0124: všech šest CREATE TABLE cílů a funkce v katalogu chyběly. ALTER ENABLE RLS a UPDATE v těle nové funkce se týkají pouze právě vytvářených portalových tabulek. Žádný zápis do starých týdnů/hodnocení. Oproti původnímu návrhu pouze dvě odsazení a koncový newline, význam identický.
- 0125: tři nové funkce chyběly. Žádné ALTER/DROP/UPDATE existujícího objektu. Provozní INSERT do practice_placements je výslovně schválený návrhem, migrace sama žádné přiřazení nevytváří.
- **Neaplikováno:** `practice_end_workplace_student` z původního návrhu obsahuje `UPDATE public.practice_placements SET ended_at=now() WHERE id=a.id`. V souladu s posledním zákazem nebyla aktivována. Ukončení v UI proto nadále není funkční. Přesun při konfliktu bezpečně odmítá již aktivovaná přiřazovací funkce; starý validátor se nemění.
- 0126: ohraničená oprava výhradně nové funkce vytvořené touto aktivací; kontrola přesně dvou výskytů chybného sloupce. Žádný zásah do profiles či jiných původních objektů.

## Ověřeno / neověřeno

| Kontrola | Skutečná DB | Poznámka |
|---|---|---|
| RLS všech 6 portalových tabulek | Ověřeno | Zapnuto, bez klientských politik – záměrný service-only návrh. |
| Anon/authenticated přímá práva portálu | Ověřeno | Žádný SELECT/INSERT/UPDATE/DELETE; autentizovaný klient ani anon nesmí volat portal RPC. |
| PUBLIC/anon EXECUTE nových funkcí | Ověřeno | Všechny kontrolované funkce bez veřejného EXECUTE; portal jen service_role, hromadné funkce authenticated/service_role. |
| Kontakty a obory: RLS + anon zákaz | Ověřeno | Authenticated čte dle RLS; zápisy kontaktů přes autorizované RPC. |
| Atomických 150 přiřazení + read-back | Ověřeno | SET LOCAL ROLE authenticated, simulovaná autorizovaná identita. |
| Telefon bez jména, firemní e-mail, hlavní kontakt/fallback | Ověřeno | Skutečné RPC a RLS, domény example.invalid, bez odeslání. |
| PIN → seznam vlastních žáků → potvrzení 4 hodin | Ověřeno na DB vrstvě | Service-role RPC; jméno osoby, známka i slovní hodnocení, potvrzení pouze v nové tabulce. |
| A nevidí B, ani týdny a potvrzení B | Ověřeno | A má 150 žáků, B dalšího; zamítnuté čtení a potvrzení B. |
| 5 chybných PINů → zámek, správný PIN po vypršení | Ověřeno | Skutečný rollback fixture. |
| Replay potvrzení, zrušená relace | Ověřeno | Druhé potvrzení odmítnuto; zrušený přístup nečte žáky. |
| Skutečná demo identita, nulová identita, anon | Ověřeno | Demo nesmí roster/přiřazení/kontakty; anon bez tabulkových a RPC práv. |
| Expirace pozvánky 14 dnů a relace 30 min | Unit ověřeno | V tomto běhu samostatně proti skutečné DB netestováno. |
| HTTP/PIN průchod přes aktivní server a browser | Neověřeno | Klíč chybí; podle podmínky uživatelky se server neaktivoval. |
| Matice vedení/OV/třídní + souběžné změny oboru | Neověřeno v tomto běhu | Skutečná dávka testována za admina; starší místní testy nenahrazují tuto matici. |
| Celá sada projektu | Nespouštěna | Cílené testy níže prošly. |

Transakční scénáře jsou v `actual-db-rollback.sql` a `actual-db-negative-rollback.sql`; spouštěny nástrojem zápisů v reálné DB, nikoli místním PostgreSQL. Všechny přípravné chybové běhy byly vráceny. Dvě opravy testu: kolize proměnné school a číselné porovnání 4 vs 4.00. Jediná oprava aplikačního DB objektu je 0126.

## Žádná trvalá testovací data

Po úspěšném ROLLBACK: testovací třída 0; practice_placements, practice_employer_contacts, practice_diary_weeks, practice_diary_entries i všech 6 portalových tabulek mají 0 řádků. class_practice_fields = 6 a school_staff_roles = 24, shodné s výchozí kontrolou tohoto běhu. Starší hodnoty 1/22 nejsou aktuální; nebyly obnovovány. Použity existující žákovské profily pouze čtením a odkazem z dočasných testovacích řádků; žádný profil/účet ani skutečný existující řádek nebyl upraven. Nebyla zakládána auth.users ani odesílány e-maily.

## Poradce a testy

Poradce po aplikaci i opravě: 384 nálezů celkem. Na nových objektech šest INFO „RLS bez politik“ a tři WARN „authenticated může volat SECURITY DEFINER“; obojí odpovídá schválenému návrhu. Nové funkce veřejnost/anon volat nesmí (ověřeno skutečnými právy). Ostatní nálezy mimo rozsah ponechány beze změny. Katalog obsahuje rovněž platformou spravovaná servisní oprávnění; ta nebyla měněna.

45 cílených frontend/unit testů + 18 Deno testů prošlo, Deno check serveru prošel. Nový test všech devíti operací bez pepperu: 503 s chybou, žádná autorizace, žádné DB volání a žádná data. Automatické sestavení: poslední kontrola build OK. Ruční build/typecheck podle pravidel prostředí nespouštěn.

## Co čeká na Tynu a další aktivaci

**PRACTICE_PORTAL_PEPPER není nastaven** (dvě kontroly seznamu jmen). Požadovaný `requires_secure_form`/add_secret zde není dostupný. Hodnota se nevyžaduje do chatu a nebyla generována místo Tyny; Tyna ji zadá v Nastavení projektu → Secrets.

Do existence klíče zůstává server v `.lovable/plan/practice-portal/server/`, nepřesunut do `supabase/functions/practice-workplace-portal/`. **Publikace aplikace sama portál nezprovozní.** Po zadání klíče pokračovat přesunem security.ts/handler.ts před index.ts, kontrolou veřejného verify_jwt=false (výchozí nastavení; nepřidávat redundantní blok) a skutečným HTTP/browser testem. `supabase/config.toml` byl pouze přečten a zůstal beze změny. Žádný deploy/publish nástroj se nevolal.

## Plán propojení – pouze text

Samostatně navrhnout čtení practice_portal_confirmations do školní fronty, žákovského výsledku a PDF. Vyřešit autoritu stavu, opravy s historií a oprávnění. Nyní žádný zápis potvrzení do practice_diary_weeks/practice_week_reviews ani změna původních čteček/validátorů.

## Zbytková rizika

- Portál není kompletně aktivní bez klíče a přesunu serveru; toto je bezpečné částečné dokončení, nikoli hotový veřejný portál.
- Ukončovací RPC neaktivována, přesun zablokován starým validátorem; nelze vydávat tyto ovladače za funkční.
- Nová přiřazovací funkce používá řádkový zámek třídy, původní přiřazení oboru advisory zámek; plná souběžná zkouška není provedena a sjednocení zámků nebylo součástí této aktivace.
- Nová potvrzení se nepromítají do původní fronty/PDF – záměrně dle zadání.

## Soubory a kredity

Nové migrace 0124–0126, platformou generované snapshoty/journal/typy; plán a výsledky v `.lovable/plan/practice-activation/`; rozšířený `.lovable/plan/practice-portal/server/security.test.ts`; roadmap a README návrhu. AGENTS.md a config.toml beze změny.

Kontrola kreditů kolem 22:52 UTC: tento požadavek dosud **11,70 kreditů**, zůstatek pracovní oblasti **69,25 kreditů**. Jde o průběžná čísla, nikoli finální účtenku; další závěrečné kroky a ostatní chaty mohou zůstatek změnit.
