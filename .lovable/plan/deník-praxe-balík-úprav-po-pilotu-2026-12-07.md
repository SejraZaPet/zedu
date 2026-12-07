# Deník praxe – balík úprav po pilotu

Doporučení: rozdělit na tři samostatně commitované části v pořadí **A → C → B**. A a C jsou převážně obrazovky; B a bod A6 potřebují nová data.

## Odhad rozsahu
- **A1–A5, A8** (jen obrazovky portálu): malý až střední, cca 15–20 kreditů.
- **A6** (úprava času / nepřítomnosti pracovištěm): střední, jde o novou migraci, serverovou akci a zobrazení u žáka, OV a v exportu. Cca 25–35 kreditů.
- **C** (nový přístupový list, výchozí datum v „Přidat žáky“): malý, cca 8–12 kreditů. Bez DB, pokud stávající obnovení pozvánky už ruší starý odkaz a PIN. Ověřit jako první krok.
- **B** (týdenní ukládání, výběr týdne, výchozí čas): střední až velký, cca 35–50 kreditů. Výchozí čas potřebuje migraci.

## A. Portál zaměstnavatele
Dotčené soubory: `src/pages/PracticeWorkplaceInvitation.tsx` (dnes 118 řádků, zhuštěný kód), podle potřeby nová komponenta `src/components/practice/PortalStudentList.tsx`, `src/practice-visual.css` a testy portálu.
1. Seznam žáků seskupený podle `class_name`: nadpis třídy s počtem žáků, české řazení podle `student-name.ts`.
2. Dlaždice „Týdny čekají na vyřízení“ bude tlačítko s filtrem (role, klávesnice, aspoň 44 px, druhým klikem zpět na vše). Stejný vzor má fronta Kontroly týdnů.
3. Štítek „Vráceno“ a dlaždice „Vráceno“ s filtrem. Potřebuje nové pole `pocet_vracenych_tydnu` v seznamu žáků (rozšíření `practice_portal_command_core`, stejně jako u B4/B5).
4. Tlačítko „Otevřít týdny“ se přejmenuje na „Otevřít deník“.
5. Po otevření se ukáže rovnou detail týdne: nejstarší čekající týden, jinak nejnovější. Mezi týdny se přepíná rozbalovacím seznamem se stavem týdne (bez seznamu týdnů jako mezikroku).
6. Úprava pracovištěm (jen čas od–do a „nebyl na praxi“, jen u odeslaného a dosud nepotvrzeného týdne):
   - Návrh migrace: tabulka `practice_diary_entry_employer_edits` (entry_id, původní a nové hodnoty, jméno odpovědné osoby, access_id, čas, nepovinná poznámka). Jen přidávání záznamů, čtení přes stávající pravidla deníku (žák vlastní, OV/vedení/admin, třídní ne). Volitelně příznak `edited_by_workplace` na záznamu dne.
   - Nová akce portálu `edit_day` v edge funkci a v `practice_portal_command_core`. Ověří relaci, přiřazení k pracovišti a stav týdne, zachová pravidlo „nepřítomnost a čas nesmí být zároveň“ a znovu přepočítá hodiny.
   - Zobrazení štítku „Upraveno pracovištěm“ s původní hodnotou: žákovský deník, detail ve frontě OV, Výkazy/PDF.
   - „Vrátit k doplnění“ zůstává beze změny.
   - Rollback SQL v `.lovable/plan/practice-portal-edit/rollback.sql`.
8. Zaškrtávátko souhlasu zmizí a nahradí ho věta s odkazy na podmínky a zpracování údajů. Klient posílá `termsAccepted`/`privacyAcknowledged` jako true. Krok kódu (`otp_send`) to už dnes dělá, server se nemění.

## B. Žák a OV
Dotčené soubory: `src/pages/StudentPracticeDiary.tsx`, `src/components/practice/PracticeDayEditor.tsx`, `src/lib/student-diary-ui.ts` a testy, nastavení období (komponenta Nastavení praxe / `class_practice_periods`).
- Nabídka všech týdnů: jen ověřit testem a v prohlížeči.
- Jeden týden na obrazovce, rozbalovací seznam a šipky předchozí/další.
- Dole tlačítko „Uložit týden“: uloží všechny změněné dny postupně stávající cestou ukládání dne. Chyba se ukáže u konkrétního dne. Rozepsané koncepty zůstanou (A1 z minula).
- Vrácený týden: „Uložit změny“ (aktivní až po úpravě), pak „Odeslat znovu“ se stávajícím potvrzovacím dialogem.
- Výchozí čas od–do: návrh migrace přidá do `class_practice_periods` sloupce `default_start_time` a `default_end_time` (nullable, bez změny existujících řádků). OV je nastaví v Nastavení praxe, kde se ukáže i počet hodin. Žákovi se předvyplní jen u prázdného dne a může je přepsat. Rollback SQL přiložen.

## C. Ostatní
- `src/components/practice/PracticeWorkplaceAccess.tsx`: tlačítko „Nový přístupový list“ i ve stavu Nepoužito/Aktivní, s potvrzovacím dialogem „Starý odkaz a PIN přestanou platit“. Použije stávající akci obnovení pozvánky. Pokud ta ve stavu aktivní neruší staré relace, navrhne se malá úprava RPC jako migrace.
- `src/components/school/WorkplaceStudents.tsx` („Přidat žáky“): výchozí začátek přiřazení = začátek období praxe třídy, nebo dnešek, pokud období chybí. Logika přiřazení se nemění.

## Rizika
- A6 je nejcitlivější: zápis pracoviště do žákových dat. Nutný rollbackovaný DB test a test, že po potvrzení týdne úprava nejde.
- Týdenní ukládání (B) může při selhání části dnů uložit týden napůl. Proto ukazovat chybu u dne a nic neodesílat automaticky.
- Výchozí čas se nesmí propsat do už uložených dnů.
- Nový přístupový list v aktivním stavu odhlásí pracoviště. Proto potvrzovací dialog.
- Portálový kód je zhuštěný a hrozí regrese. Před úpravou rozdělit na menší komponenty bez změny chování.
- Prohlížeč portálu potřebuje PIN, bez něj jen simulované odpovědi.

## Pořadí
1. A1–A5, A8 (bez DB) a commit.
2. C a commit.
3. A3 (pole vrácených týdnů) + A6: migrace ke schválení, pak kód a commit.
4. B: nejdřív UI (výběr týdne, Uložit týden, vrácený týden), pak migrace výchozího času po schválení, commit.

Všude: bez publikace, bez AGENTS.md, migrace vždy nové a s rollbackem, aplikace až po schválení.
