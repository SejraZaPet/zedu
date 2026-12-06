# Přidat období – diagnostika 6. 12. 2026, 09:12 UTC

## Příčina a nově zjištěný stav

Hlášený stav „0 období“ už při první kontrole neplatil. Existuje období `f2fa7856-860e-4ddb-9771-96d904237d12`, Č3.A (`ea31ecae-be78-457d-9376-62a5723b4b75`), škola Žatec, **30. 11. 2026 až 30. 6. 2027**, poznámka prázdná, autor administrátorka `4fbc5d51-172e-434a-a980-b52932f2bd9a`, vytvořeno **09:11:54.976697 UTC**. Toto období vzniklo před zahájením této kontroly a není testovacím řádkem.

Dostupné HTTP logy dokládají POST do `class_practice_periods` v 09:11:54.945 UTC se stavem **201**, následné ověření uloženého období GET **200** v 09:11:55.214 UTC a načtení přehledu GET **200** v 09:11:55.662 UTC. Není to zápis do jiné tabulky. Nový turnus `dd770031-c714-427b-9bac-1f7c5fd8fae5` je nezávislý řádek, od 30. 11. 2026 do 30. 6. 2027.

Ve sledovaných dostupných logách 06:00 až 09:25 UTC nebyl doložen neúspěšný POST do tabulky období. Logy nemusí být úplné; nepřítomnost požadavku nedokazuje, že Tyna tlačítko nestiskla. Původní konkrétní neúspěch ani jeho příčina nejsou prokázány. **RLS, validaci ani chybné tlačítko nyní nelze označit za příčinu.**

## Změněno

- Aplikační kód, chybové hlášky, DB objekty/RLS a skutečná data se neměnily: chyba ukládání se nyní nereprodukovala, předchozí ověření zápisu a viditelné chyby už fungují.
- Rozšířen uchovávaný transakční test o přesné květnové období, poznámku a volání `my_practice_diary_classes()` pod identitou skutečného žáka, ne administrátorky.
- Přidáno toto hlášení a textový návrh případného INSERT. Návrh **nespuštěn** a vzhledem k existujícímu období není nyní potřebný.
- Žádná publikace, nasazení ani změna AGENTS.md.

## Ověřeno

### Skutečný prohlížeč, 1280×1800 / 390×844

Přihlášená administrátorka, školní náhled, `/skola?view=practice-periods`, zvolena Č3.A. Přehled v obou šířkách ukazuje existující období **2026-11-30 – 2027-06-30**.

Vyplněn začátek 30. 11. 2026, konec 31. 5. 2027, poznámka „Praxe Č3.A“. Samotné vyplnění nevyvolá žádný zápis. **Kliknutí na Přidat období** vyvolá právě jeden správný požadavek do `class_practice_periods` se správnou třídou, školou, autorem, daty a poznámkou. Tento požadavek byl **zablokován před odesláním** kvůli zákazu změn dat; nebyla simulována úspěšná odpověď. UI v obou šířkách zobrazilo:

> Uložení období se nepodařilo potvrdit. Obnovte přehled a zkontrolujte období, než jej přidáte znovu.

Žádné falešné potvrzení úspěchu, žádné chyby stránky ani vodorovné přetečení. Automatické PATCH profilu byly také blokovány před odesláním. Snímky: `/tmp/browser/practice-period-click/1280-existing-period.png`, `390-existing-period.png`, `1280-failed-save.png`, `390-failed-save.png`.

### Skutečná DB, transakce vrácené zpět

1. Pod identitou administrátorky a rolí authenticated vloženo dočasné období `8048ad32-f2ea-44e5-a679-28a61976aef1`, Č3.A, 30. 11. 2026–31. 5. 2027, „Praxe Č3.A“. Ověřen read-back přesných dat. RLS a validace zápis přijaly.
2. V téže transakci nastavena identita žáka `fdcd46a5-08f2-450e-a004-d051013f1d6c`. `my_practice_diary_classes()` vrátilo Č3.A. Následoval **ROLLBACK** celé transakce.
3. Samostatná čtecí transakce pod identitou téhož žáka ověřila, že Č3.A je dostupná **i po rollbacku**, díky skutečnému období již uloženému v 09:11:54 UTC.
4. Kontrola po rollbacku: **1 skutečné období, 0 dočasných řádků**. Původní skutečný řádek beze změny. Žákův aktivní placement `dc040f9a-edf4-448c-b8f8-a4ec8c7ae2e1` zůstal zachován.

## Neověřeno

- Co se stalo při starším konkrétním pokusu: nelze dokázat nestisknutí tlačítka ani určit nedoloženou historickou chybu.
- Úspěšný zápis z našeho browseru proti DB: úmyslně blokován. Skutečný předchozí zápis doložen HTTP 201, řádkem a následným čtením; naše UI kontrola ověřovala pouze skutečné čtení a zablokované kliknutí.
- Prohlížeč přímo přihlášený jako uvedený žák nebyl použit; dostupnost jeho deníku ověřena skutečným RPC pod jeho identitou v rollbacku, nikoli pouze admin view-as student. Žákovská dlaždice načítá toto RPC při otevření stránky a dále každých 60 sekund; pokud je stále skrytá, doporučeno obnovit žákovskou stránku a ověřit přihlášený účet.

## Testy a kredity

**54/54** cílených testů prošlo (potvrzení uložení období, práva a aktivace, izolace akcí pracoviště), ESLint i diff check bez chyb, poslední automatické sestavení **build OK**. Uchovávaný SQL test se stejnými kontrolami ověřen proti skutečné DB v rollbacku. Konečná kontrola znovu potvrdila 1 skutečné období, 0 dočasných řádků a nezměněný aktivní placement.

Výchozí zůstatek **48,14 kreditu**, poslední ověřený zůstatek **44,34 kreditu**; rozdíl 3,80 kreditu. Bez přiblížení k hranici 8 kreditů.