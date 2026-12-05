# Samostatný audit ZAMĚSTNAVATELÉ

Bez deploye, AGENTS.md, účtů, e-mailů, existujících dat nebo trvalých testovacích řádků. Všechny DB testy v BEGIN/ROLLBACK s request.jwt.claims a ROLE authenticated/anon.

## Reprodukované vady
- Přímé import_practice_workplaces přijalo `=1+1`, přestože CSV náhled vzorce odmítá. Povolená drobná oprava jen nové funkce F2: před vložením projít textové hodnoty company_name, registration_number, company_address, name, address a odmítnout počáteční =,+,-,@ po bílých znacích. Žádné RLS/grant změny.
- Chybí kopírování textu pozvánky a obnova archivu ve frontendovém ovládání.
- Načítání bez stránkování může oříznout data na limit API; načítat autorizované 500řádkové stránky se stabilním pořadím, zobrazovat 20 pracovišť na stránku a zachovat hledání nad úplným seznamem.
- Chyba formuláře byla za modalem; zobrazit ji uvnitř a validovat délky/IČO před uložením.
- Výběr pracoviště v F3 původně filtroval archiv provozovny, nikoli archiv firmy; nyní vyřazuje oba a historická přiřazení ponechává.
- Aktuální stav „dohoda chybí“ byl nesprávně nahrazen „vypršela“ kvůli staré podepsané dohodě; aktuální stav má nyní přednost.
- Klávesové zaměření se po Escape nevracelo na tlačítko detailu; reprodukováno a opraveno s opakovaným browser testem.

## Výsledky – samostatný blok ZAMĚSTNAVATELÉ

| Kontrola | Výsledek |
|---|---|
| Unit regrese zaměstnavatelů | 24/24 prošlo; spolu s turnusy a přístupem deníku 42/42 |
| Celá projektová unit sada po doplnění | 2155 prošlo / stejných 13 původních selhání mimo deník; 358 souborů prošlo / 5 selhalo |
| Lint všech dotčených TS/TSX souborů | Prošlo, 0 chyb / 0 varování |
| Automatické sestavení platformy | Build OK; ruční produkční sestavení nebylo spuštěno |
| DB vytvoření firmy → tři pracoviště (A/B/A+B) | Prošlo pod authenticated vedení; společná firma znovu použita, UTF-8 zachováno |
| DB kontakty | Prošlo vložení, odmítnutí přepsání jména, ukončení původního + nový kontakt; oba zůstaly v historii |
| DB dohody | Prošlo missing/signed/platnost do včetně posledního dne; varování vypršela a precedence aktuální missing ověřeny unit + browser |
| DB pozvánky | Prošlo 64hex token, SHA-256 v DB místo čitelného tokenu, rotace/revokace starého, expirace +7 dní, rotace již expirovaného, pouze jedna nerevokovaná a limit 10/h; přímý UPDATE accepted odmítnut |
| Pozvánka jednorázové přijetí | Neověřeno / není implementováno: F2b a účty zůstávají zakázané. Nesmí se tvrdit ověřené spotřebování tokenu |
| DB archiv/obnova | Prošlo pro pracoviště i firmu; historie přiřazení stále čitelná, archivovanou provozovnu trigger odmítl přiřadit |
| DB unikátnost/import | Duplicitní IČO v jedné škole odmítnuto; stejná firma/IČO/název pracoviště v jiné škole přijat. Duplicitní pracoviště stejné firmy odmítnuto. Import znovu používá firmu s totožným IČO |
| Firma bez IČO – jedinečný název | DB takové omezení nemá, import název vyhledá/reužije. Změna významu unikátnosti vyžaduje rozhodnutí Tyny; nic dalšího v SQL změněno nebylo |
| DB izolace A/B a více oborů | Prošlo A nevidí/neaktualizuje B; B nevidí/neaktualizuje A; A+B vidí oba vedoucí, nesmí svévolně měnit oborové složení; společnou firmu bez všech oborů nelze upravit |
| DB vedení a ostatní role | Prošlo vedení vlastní školy a helpery; třídní, běžný učitel, žák, demo učitel/žák nemají SELECT v pěti F2 tabulkách ani školy/helper oprávnění; zvlášť odmítnuty INSERT firmy/pracoviště/kontaktu/dohody, příprava pozvánky a UPDATE pracoviště pro těchto pět identit. Anon SELECT/RPC odmítnuty |
| DB import atomický | Při chybě druhého řádku, duplicitě, chybném IČO a dlouhých hodnotách nevznikly ani firmy ani pracoviště. Prázdný, NULL a 5000řádkový import odmítnuty |
| DB =,+,-,@ | Reprodukována chyba přímého RPC; opravena 0114, 24 kombinací čtyř textových polí/prefixů/bílých znaků v dvouřádkovém importu odmítnuto atomicky |
| DB limity poznámek | Kontakt 501 a dohoda 2001 znaků odmítnuty. Kontakt je interní text, nesprávně vypadající e-mail/telefon se zachoval; není to validované kontaktní pole |
| HTML/script | DB uchovává jako text; browser CSV náhled text escapuje, žádný script vložen do sekce. Neprovádí se automatické odstranění uživatelského textu |
| Browser desktop 1280 / mobil 390 | Úplný simulovaný průchod na skutečné přihlášené relaci: prázdno, formulář/chyby/IČO, dva obory, kontakt + ukončení/historie, dohody, pozvánka + kopie odkazu i textu, archiv/obnova, hledání/filtry, CSV chyby + potvrzení → viditelný záznam |
| Browser velký seznam | 1205 pracovišť, 61 stránek, druhá stránka i hledání posledního záznamu za původním API limitem prošly |
| Browser loading/error | Prošlo viditelné načítání, úmyslná simulovaná 500, chybová hláška a úspěšné obnovení; jde o očekávanou testovací 500, ne ostrou chybu |
| Přístupnost | Štítky formulářů použity pro všechny kroky; Tab zůstává v dialogu a Escape vrací focus na detail. Vizuálně zkontrolován mobil/desktop bez přetečení. Úplná měřená kontrastní/čtečková kontrola neověřena |
| Napojení F3 browser | Aktivní pracoviště v nabídce; archivované pracoviště i firma vyřazeny, historické přiřazení zůstává viditelné. Ověřeno obě velikosti, žádná pageerror |
| Skutečný end-to-end zápis browser→DB | Záměrně neproveden: zápisy browseru jsou lokální simulace; skutečné DB zápisy samostatně ověřeny transakčně s ROLLBACK |

## Rozsah oprav a soubory
Opravy: PracticeEmployersManager, PracticeRotationsManager, practice-employers.ts/test; nová migrace 0114 pouze importní funkce (navíc odmítá NULL). Beze změny RLS/grantů. Uloženy opakovatelné browser skripty practice-employers-browser.py a practice-employers-placement-browser.py, transakční regrese import-security/lifecycle; předchozí F2 test ponechán.

## Konečná data
Před a po: school_modules 1, school_staff_roles 1 (Tynino přiřazení), class_practice_fields 0, všech pět F2 tabulek 0, practice_placements 0. Žádné testovací řádky nezůstaly, žádné skutečné řádky se neměnily. Bez nasazení, e-mailů, auth účtů a AGENTS.md.

## Rollback importní opravy – pouze návrh, nespouštět
```sql
CREATE OR REPLACE FUNCTION public.import_practice_workplaces(p_school uuid,p_rows jsonb) RETURNS uuid[] LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r jsonb; c uuid; w uuid; ids uuid[]:=ARRAY[]::uuid[]; f text[];
BEGIN
 IF NOT public.practice_employer_school(p_school) THEN RAISE EXCEPTION 'Nemáte oprávnění ke správě pracovišť'; END IF;
 IF jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR octet_length(p_rows::text)>1000000 THEN RAISE EXCEPTION 'Import musí obsahovat 1 až 200 řádků'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  SELECT array_agg(value) INTO f FROM jsonb_array_elements_text(r->'field_keys');
  SELECT id INTO c FROM public.practice_companies WHERE school_id=p_school AND archived_at IS NULL AND CASE WHEN COALESCE(r->>'registration_number','')<>'' THEN registration_number=r->>'registration_number' ELSE registration_number='' AND lower(btrim(name))=lower(btrim(r->>'company_name')) END LIMIT 1;
  IF c IS NULL THEN INSERT INTO public.practice_companies(school_id,name,registration_number,address) VALUES(p_school,r->>'company_name',COALESCE(r->>'registration_number',''),COALESCE(r->>'company_address','')) RETURNING id INTO c; END IF;
  INSERT INTO public.practice_workplaces(school_id,company_id,name,address,field_keys) VALUES(p_school,c,r->>'name',COALESCE(r->>'address',''),f) RETURNING id INTO w;
  ids:=array_append(ids,w);
 END LOOP;
 RETURN ids;
END $$;
```

## Rozlišení záměru od chyby
Kontakt je interní poznámka, nikoli validovaný e-mail/telefon: libovolný text do 500 znaků je záměrně přípustný. CSV má jen šest sloupců, žádné e-mailové/telefonní pole. HTML v buňkách zůstává prostý text, React ho neinterpretuje. Firma bez IČO nemá jedinečný název v DB (import název vyhledá/reužije), novou unikátnost nenavrhovat bez rozhodnutí a kontroly dat. Jednorázové přijetí/spotřebování pozvánky nelze testovat: F2b přijetí je zakázáno a není implementováno; ověřit pouze hash, rotaci, expiraci +7 dní a zákaz přímého přijetí.