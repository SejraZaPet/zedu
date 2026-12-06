# Období praxe a dlaždice – 6. 12. 2026

## Příčina: doložené skutečnosti a hranice zjištění
- `class_practice_periods` skutečně obsahuje **0 řádků**. Č3.A má obory `kuchar_cisnik` a `vyrobce_potravin`, škola má zapnutý modul do 30. 6. 2030, žák nemá přepsání include/exclude. Aktivní placement je `dc040f9a-edf4-448c-b8f8-a4ec8c7ae2e1`, Č3.A, 30. 11. 2026 až 31. 8. 2027, `ended_at NULL`.
- Po dočasném vložení přesných dat období pod skutečnými právy přihlášené administrátorky v transakci vrácené zpět vrací `practice_student_active` true a `my_practice_diary_classes` nabízí Č3.A. Stávající RLS, validátor, škola a obory tedy tento konkrétní zápis neblokují.
- V téže části UI jsou dvě odlišná nastavení: **Období praxe** ukládá do `class_practice_periods`, zatímco dřívější **Rozsah praxe a turnusy / Praxe od–do / Uložit předvolbu** ukládá pouze do `practice_rotation_presets`. Tam skutečně je předvolba Č3.A z 07:35:12 UTC, od 30. 11. do **6. 12. 2026**, a ukončená starší předvolba. To dokládá uložení turnusu, nikoli období. Nelze z toho dokázat, které tlačítko Tyna při dřívějším pokusu použila.
- Konkrétní historický požadavek uložení období, jeho odpověď ani zadané hodnoty nejsou v dostupné telemetrii. **Nelze tvrdit, že příčinou byla RLS nebo tichá chyba, ani že Tyna použila nesprávný formulář.** Původní UI nemělo pozitivní potvrzení zápisu, read-back a při chybějící relaci se vracelo bez vysvětlení; nyní jsou tyto nedostatky opraveny.

## Změněno
- Uložení období potvrzuje konkrétní id, třídu, školu a data **až po dalším čtení z databáze**. Prázdná či jiná odpověď není úspěch; žádné automatické opakování zápisu. Zůstávají původní práva.
- Viditelné potvrzení a toast; srozumitelné rozlišení chyb oprávnění, rozsahu, oboru a školy. Chyba zůstává mimo podmíněně zobrazený formulář. Chybějící přihlášení už není tichý návrat. Aktualizace konce období kontroluje vrácenou hodnotu a potvrzuje úspěch.
- Turnus je označen **Dny praxe a turnusy / Turnus od–do**, bez změny jeho dat nebo pravidel. Bez období výslovně upozorňuje, že samotný turnus ani placement deník nezpřístupní.
- Žák: **Učím se** už není dvousloupcová dlaždice. **Deník praxe** je vložen hned za ní se stejnou sdílenou podobou. Odstraněna mobilní výjimka, která roztahovala poslední Rozvrh na dvě dlaždice. Aktivace deníku zůstává výhradně `my_practice_diary_classes`.
- Učitel: **Kontrola deníku praxe**, jeden vstup pro kombinovaná práva. OV a vedení mohou vstoupit i před obdobím; samotný třídní jen s aktivním obdobím dostupné třídy, bez práv žádný vstup. Žák/rodič nezískávají učitelskou dlaždici.
- Počítadlo používá stejnou oprávněnou frontu a posledních 90 dnů jako PracticeReviewQueue, pouze nehodnocené týdny a managed třídy, kompletní stránky po 500. Při nule/chybě se skrývá; třídní bez managed tříd frontu vůbec nenačítá. Obnovuje se po minutě a při návratu do okna.
- Stejná dostupnost v počítačovém i telefonním menu, včetně admina školy/vedení přes dostupná práva. Žádné nové role, oprávnění, změny DB objektů nebo RLS.
- Návrh vložení období je v `insert-proposal.sql`; **nespuštěn**.

## Pravidla a zkontrolovaná místa
**Pravidlo:** Uložené období musí být skutečně dohledatelné u zvolené třídy; turnus a placement nejsou náhradou. Vstupy a čekající týdny musí odpovídat existujícím právům. Třídní nikdy nezískává hodnocení a přílohy z nové dlaždice.

| Místo | Kontrola | Výsledek |
|---|---|---|
| SchoolAdmin → Období praxe, PracticePeopleManager | přečteno + skutečný browser | předává vybranou třídu a školu, používá společné PracticePeriods |
| SchoolAdmin → Obory a třídní | přečteno | používá tentýž formulář a upozornění Nastavit období praxe |
| TeacherPracticeDiary → období | přečteno + otevřeno skutečně | stejný formulář, editable jen původní rights.manage |
| PracticePeriods: přidání / konec | přečteno, testy, browser neplatných dat | potvrzení zápisu/read-back a chyby, podmínky práv beze změny |
| PracticeRotationsManager | přečteno + skutečný formulář | ukládá turnus zvlášť; odlišen název a varování, neaktivuje období |
| usePracticeAccess / loadPracticeAccess | přečteno | existující RPC a autorizované čtení období; background refresh neodmontovává formulář |
| SchoolPreviewBoundary / school-preview-scope | přečteno + regresní testy | školní filtry zachované; výběr potvrzení zápisu nyní obsahuje school_id/class_id |
| StudentDashboard / StudentPracticeDiaryTile | přečteno, testy, skutečný admin view-as user | stejně velké dlaždice, aktivace stále původním RPC |
| StudentPracticeDiary | přečteno | čte stejnou aktivaci; aktivní placement, bez období žádná nová aktivní praxe |
| TeacherDashboard / PracticeDiaryTile | přečteno + skutečný browser | jedna dlaždice podle práv; počítadlo serverové fronty |
| SiteHeader: počítačové a telefonní menu | přečteno + skutečný browser | stejné pravidlo dostupnosti a stejný cíl |
| PracticeReviewQueue / loadPracticeReviewQueue | přečteno + testy | sdílená stránkovaná fronta, filtrovaná managed třídami |
| PracticeReports / PDF | přečteno + regresní testy | třídní pouze docházka; hodnocení/popisy pouze managed třídy; PDF bez fotografií |
| PracticeAttachments | přečteno | existující autorizované čtení, žádná nová cesta pro třídního |
| SchoolSetupChecklist | přečteno | neslouží k zápisu období, žádný skrytý automatický zápis |
| my_practice_access / practice_class_active / practice_student_active / my_practice_diary_classes | přečteno + skutečný rollback | modul, členství, období a overrides se respektují |
| class_practice_periods RLS / practice_class_rows_validate / practice_class_field_link_guard | přečteno + rollback | adminův správný zápis projde, třídní odmítnut; nic nezměněno |
| my_practice_review_queue | přečtena aktuální DB definice + rollback | pouze submitted týdny a původní autorizace; třídní nemá frontu |
| Serverové funkce / úlohy na pozadí | prohledány supabase/functions a spotřebitelé class_practice_periods | žádný další zapisovač období nalezen; automatické vytváření období nepřidáno |

## Ověřeno
- **109/109** cílených a regresních testů (19 přehledů/vstupů + 90 logiky, turnusů, školní izolace a kontrastu), ESLint bez chyb; automatické sestavení **build OK**.
- Skutečné DB transakce s rollbackem: administrátorka uloží období Č3.A; žák Č3.A jej vidí; třídní Č2.A má docházku, nemá správu ani frontu, vložení období mu RLS odmítne; OV má vlastní dostupné obory a Č3.A; kombinovaný OV+třídní/admin má sloučený přístup; učitel bez práv nemá dostupné třídy/obory/vedení. Kombinovaný skutečný účet je současně globální admin: nejde o důkaz čistého účtu OV+třídního bez admin role.
- Po rollbacku **0 období**, aktuální placement stále aktivní, žádný placement upraven či smazán. Žádná migrace, změna RLS ani návrh INSERT se nespouštěly.
- Reálný browser, žádné simulované odpovědi: školní formulář Č3.A 1280×1800/390×844, neplatné datum ukáže srozumitelnou chybu bez zápisu období; platné hodnoty 30. 11. 2026 / 31. 8. 2027 lze vyplnit, bez uložení.
- Reálný browser: přihlášená administrátorka a školní náhled, nová dlaždice a menu v obou šířkách, kliknutí otevře skutečný učitelský deník. Žádné chyby stránky ani vodorovné přetečení.
- Reálný admin view-as user: žákovské dlaždice jednotné šířky 271 px na desktopu / 173 px na telefonu, stejné výšky a bez přetečení. Bez období je Deník praxe správně skrytý. Není to přihlášení testovacího žáka.
- Zákaz zásahů do AGENTS.md, publikace a deploye respektován. Při prvním otevření se spustil běžný automatický zápis `profiles.last_active_at` přihlášené administrátorky; následné browser kontroly mají všechny přímé zápisy a notebookový zapisovací RPC zablokované. **Žádná praxová data nebyla trvale změněna.**

## Neověřeno / blokováno
- Přesná historická příčina Tynina neuložení: chybí záznam původního požadavku a odpovědi.
- Skutečné úspěšné uložení období přes browser a následná dlaždice testovacího žáka: zákaz trvalých zápisů, období zůstává prázdné. DB cesta ověřena v rollbacku, potvrzení UI jednotkovými testy. Tyna se dle zadání přihlásí jako student sama po uložení období.
- Samostatné reálné browser relace učitele jen třídního, čistého OV, OV+třídního bez admin role a učitele bez práv: přihlášen byl pouze požadující admin. Práva ověřena skutečnými RPC v rollbacku a cílenými testy, nikoli simulovaným browserem těchto účtů.
- Jemná oborová izolace žáků **uvnitř víceoborové třídy** je dosavadní samostatná etapa E: stávající review RPC i filtr fronty používají třídní práva/obory třídy. V této UI změně nebyla rozšířena ani nahrazena autorizace. Samostatnou úpravu DB nelze zahrnout do rozsahu „RLS neměň“.
- Bezli.cz po publikaci neověřeno; nic publikováno.

## Kredity
Začátek 80,26; poslední ověřený zůstatek 68,75, rozdíl 11,51 kreditů před závěrečným uložením. Bez přiblížení k bezpečnostní hranici 8 kreditů.
