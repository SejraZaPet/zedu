# Hromadné přiřazování u pracoviště – výsledek

## Změněno
- U pracoviště počet aktuálních žáků, Přidat žáky v seznamu i detailu, okamžité ukončení s potvrzením, sbalená historie a počty nepřiřazených podle tříd ve stejném oboru.
- Dialog: skutečný obor žáka, žádné jiné obory; výběr tříd, hledání bez diakritiky, výchozí bez pracoviště, výběr všech viditelných a počet vybraných. Jedno období, předvolby konce praxe/školního roku. Mobilní karty a přichycený spodní příkaz.
- Původní formulář přiřazování v turnusech nahrazen odkazem; logika turnusů/předvoleb/výjimek zůstává.
- Nové RPC pouze ve zdrojovém návrhu `workplace-students/functions.sql`, nikoli v automaticky aplikovaných migracích. Čtecí data bez kontaktů/hodnocení; hromadný zápis max 500, serverová autorizace po každém žákovi, zámky a atomický rollback při chybě. Nová funkce ukončení používá jen povolený ended_at.
- Nový vnořený čtecí výsledek je zahrnut do centrální ochrany náhledu školy.
- Existující DB objekty, skutečná data, AGENTS.md, e-maily a nasazení beze změny.

## Ověřeno
| Oblast | Výsledek |
|---|---|
| Unit/regrese | 72 testů / 6 souborů prošlo: filtr oboru/tříd, hledání, výchozí bez pracoviště, konflikty, školní rok, 150 žáků, více členství; turnusy, zaměstnavatelé a školní náhled |
| Místní SQL | Skutečný PostgreSQL, izolované fixtures a nové funkce v jedné transakci, zakončené ROLLBACK; 150 INSERT atomicky, cizí obor i žák skutečně jiné testovací školy odmítnuti, selhání dávky vrátí všechny předchozí zápisy |
| Role SQL | Vedení, Vedoucí OV a třídní vlastní třídy; demo nepřečte ani nezapíše, anon nemá EXECUTE ani SELECT; neaktivní modul odmítne zápis; 501 odmítnuto |
| Stávající trigger | Přesná kopie production practice_rotation_validate v místním fixture. Zkrácení valid_to odmítnuto. Konfliktní p_move nic nezmění; ukončení zachová 150 řádků a označí jen jeden |
| Browser | 1280 a 390 px, přihlášená relace se simulovanými školními daty/RPC; 150 žáků jedním zápisovým požadavkem, načtení po reloadu, obor/hledání/výchozí filtr, bezpečné vysvětlení blokovaného přesunu, ukončení a historie |
| Vzhled | Snímky dialogu desktop/mobil vizuálně zkontrolovány, žádné přetečení stránky ani pageerror |
| Kvalita | Lint nových UI/helper/test souborů bez chyb; automatické sestavení build OK |

## Neověřeno a blokované
1. **Neaktivováno v ostré databázi.** Nové funkce existovaly pouze v místním ROLLBACK. V aktuálním náhledu se bez nich zobrazí „Hromadné přiřazování zatím není aktivované“, Přidat žáky je vypnuté. Nejde o dokončený ostrý provoz.
2. **Přesun není implementován jako skutečný zápis:** existující `practice_rotation_validate()` dovoluje pouze změnu ended_at, nikoli valid_to; uvedeno v plánu. Nový p_move při konfliktu vrací vysvětlení, bez změn. Není obcházen trigger ani nahrazována historie falešnými řádky.
3. **Třídní vstup:** nové RPC autorizuje jen jeho vlastní třídy, ale dosavadní `my_practice_employer_schools()`, `practice_employer_school()`, politiky `practice_workplaces` a `practice_rotation_roster()` třídnímu neumožňují zaměstnavatelský panel. Vyžaduje samostatný vstup jen pro přiřazování, bez cizích kontaktů/hodnocení. Tyto existující objekty se neměnily.
4. **Přesun k budoucímu datu** potřebuje schválení nové varianty existujícího validátoru a čteček, které nyní ignorují ukončené řádky. Pouhé ended_at=now() by zrušilo staré přiřazení ihned, nikoli den před přesunem.
5. Celá projektová sada a skutečný browser zápis proti školním datům nebyly spuštěny. Místní helpers rolí/modulu jsou testovací model; production RLS matrix tím není ověřena.
6. Browser třída obsahovala 150 žáků; kombinace více tříd se testovala jednotkově, nikoli samostatným browser průchodem.
7. Období je nejbližší konec aktivního období mezi odpovídajícími třídami, fallback 31. srpna; samostatné odvozování z turnusů není doplněné. Více současných odpovídajících členství žáka se bezpečně odmítá, nevybírá náhodnou třídu.
8. Firemní rozbalovací hierarchie nebyla přepracována; vstup je u existujícího seznamu a detailu pracovišť s názvem firmy.

## Existující objekty pouze vypsané k případné změně
- `practice_rotation_validate()` a čtečky pracovišť/deníku používající `ended_at IS NULL`: úprava intervalového přesunu, nikoli jen ukončení.
- `my_practice_employer_schools()`, `practice_employer_school()`, `practice_rotation_roster()` a politiky pracovišť: samostatná minimalizovaná čtecí cesta pro třídního; nikdy nepřidávat práva na kontakty/hodnocení.
- Žádný SQL pro změnu těchto objektů se nespustil.

## Soubory
`src/components/school/WorkplaceStudents.tsx`, `src/lib/workplace-students.ts`, `src/lib/workplace-students.test.ts`, `PracticeEmployersManager.tsx`, `PracticeRotationsManager.tsx`, `school-preview-scope.ts` a jeho test, roadmap a tento plán/SQL/rollback.

## Kredity
Přesná spotřeba ani zůstatek nebyly měřeny; nelze vydávat odhad za skutečný stav kreditu.