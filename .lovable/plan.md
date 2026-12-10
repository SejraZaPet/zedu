# Pracovní listy – tisk a stránkování (list „Výživa“)

## Co jsem potvrdila čtením kódu

- **Prázdná strana (A).** Domněnka platí jen zčásti.
  - `.ws-content { min-height: 273mm }` (`worksheet-print-renderer.ts`) se v `@media print` vynuluje **jen** v režimu `body.ws-preview-paginated`. Běžný tisk bez rozdělení stránek ho ponechá. Tisková plocha je přitom 297 − 14 − 16 = **267 mm**, takže tento blok přeteče o 6 mm a vznikne prázdná strana.
  - `.ws-page { min-height: 297mm }` se v tisku vynuluje vždy (`min-height: 0 !important`), takže sám prázdnou stranu nezpůsobí.
  - V rozděleném režimu (`worksheet-pdf-export.ts`) se každá strana plní, dokud spodní okraj bloku nepřesáhne výšku obsahu na obrazovce o +1 px. V tisku je pak `height: auto` a každá strana má `break-after: page`. Stačí, aby tiskový výpočet písma nebo okrajů vyšel o pár bodů vyšší, a poslední řádek pro psaní přeteče na novou stranu. To odpovídá hlášení: jedna čárkovaná čára nahoře na straně 3 a zbytek prázdný.
  - Blok, který je sám vyšší než strana, se v náhledu ořízne (`overflow: hidden`), v tisku ale přeteče.
- **Dělení řádků pro psaní.** Řádky pro psaní, prázdné místo i položka jako celek mají `break-inside: avoid`. Prohlížeč je tedy rozdělí jen tehdy, když blok přesahuje stranu nebo když stranu přeteče rozdělovací skript (viz výše).
- **Osamocený nadpis (B).** `section_header` je samostatná položka. Skript i editor rozdělují položku po položce a nadpis nijak neváží k následujícímu bloku. `break-after: avoid` na `.ws-item-prompt` platí jen uvnitř jedné položky.
- **Náhled ≠ tisk (C).** Editor rozděluje vlastním algoritmem `paginateWorksheetEditorItems` (`worksheet-editor-pagination.ts`). Počítá v pixelech editoru s pevnou kapacitou 640 px (`WorksheetEditor.tsx` ř. ~863). Tisk a PDF rozdělují měřením vykresleného HTML z rendereru. Jsou to dva různé výpočty nad jiným vzhledem.
- **Tip na záhlaví a zápatí.** Věta „vypněte záhlaví a zápatí prohlížeče“ už v editoru je (ř. ~3164). Doplním ji i do tlačítek tisku u žáka a do náhledového okna tisku.
- **Enter (D).** Zatím neověřeno. Prvním krokem části 2 je zjistit, co Enter dnes v editoru dělá. Řešením bude blok „Mezera“.

## Část 1 – malá oprava A+B (≈ 10–15 kreditů, bez změn v DB)

1. CSS tisku: vynulovat `min-height` u `.ws-page` i `.ws-content` ve všech tiskových režimech. Poslední strana dostane `break-after: auto` přes vlastní třídu `ws-page--last`, ne přes `:last-of-type`.
2. Rozdělovací skript: rezerva 3 mm pod tiskovou plochou. Prázdné strany na konci se odstraní. Blok vyšší než strana se v tisku i v náhledu povolí dělit a v editoru se označí varováním.
3. Nadpis a výzva se svážou s následujícím blokem. Skript bere `section_header` a hned následující položku jako jeden nedělitelný celek. Celek se přesune na novou stranu, když se na zbytek strany nevejde; když je delší než celá strana, zůstane nadpis s prvním blokem a pokračuje se dál. V CSS se doplní `break-after: avoid` na `.ws-section-header`.
4. Tip „Vypněte záhlaví a zápatí“ i v tiskových dialozích u žáka a v náhledu.
5. Testy: rozšířit `worksheet-print-density.test.tsx` a přidat čisté testy rozdělování:
   - poslední strana nikdy není prázdná;
   - nadpis nezůstane posledním prvkem strany;
   - golden HTML CSS obsahuje tisková pravidla.
   Ověřím v prohlížeči náhledem tisku na listu podobném „Výživě“ s generovanými daty. Skutečný list učitelky neupravím.

## Část 2 – nové bloky a volby (≈ 25–35 kreditů, bez změn v DB)

Datový model (`worksheet-spec.ts`) – vše nepovinné, staré listy se chovají stejně:
- nové typy `page_break` a `spacer` (`spacerMm`: 5–100, výchozí 10);
- nové příznaky na `WorksheetItem`: `startOnNewPage?: boolean`, `keepTogether?: boolean`. Chybějící hodnota znamená dnešní chování; řádky pro psaní a prostor pro odpověď zůstávají vždy nedělitelné.

Oba nové typy mají 0 bodů, žádné číslo, nejsou v klíči, ve skóre ani ve variantách A/B a AI je negeneruje. Upraví se:
- výpočty bodů a číslování;
- `teacher-key`;
- normalizace a kontrola kvality (QA);
- schéma pro AI (enum, aby zachovalo `spec`);
- žákovský přehrávač (zobrazit mezeru, ignorovat zalomení).

Editor: oba bloky v paletě, editor výšky mezery a dvě volby v nastavení bloku. Všechny změny přes `updateSpec`, aby fungovalo zpět, automatické ukládání i metadata.

## Část 3 – jeden renderer pro náhled i tisk (≈ 20–30 kreditů)

- Rozdělování stran se přesune z inline skriptu do sdílené čisté funkce `worksheet-pagination.ts`. Vstupem jsou výšky v mm a pravidla (vazba nadpisů, nová strana, zalomení, nedělit). Používá ji tisk i PDF.
- Náhled stran v editoru vykreslí HTML rendereru v iframe (stejné CSS, A4 v mm, okraje 14/14/16). Výšky se měří tam, takže kapacita 640 px zmizí.
- Mezi stranami se zobrazí hranice A4 a štítek „Konec strany N“ (jen na obrazovce, ne v tisku).
- Rozmístění bloků do stran zůstává jen přeskupením existujících ID, podle pravidla v AGENTS.md.

## Dotčené soubory

`src/lib/worksheet-print-renderer.ts`, `src/lib/worksheet-pdf-export.ts`, `src/lib/worksheet-editor-pagination.ts` (nahradí ho nový `worksheet-pagination.ts`), `src/lib/worksheet-spec.ts`, `src/pages/WorksheetEditor.tsx`, `src/components/worksheet-items/*` (editory nových bloků), `src/components/worksheet/StudentWorksheetPrintButtons.tsx`. Dále výpočty bodů, klíče a QA v `src/lib/worksheet-*` a testy v `src/test/worksheet-*`.

## Rizika

- Měření v iframe je asynchronní (písma, obrázky). Na stav „ready“ se musí čekat stejně jako dnes, jinak náhled poskočí.
- Uložené listy s dlouhými bloky se mohou rozdělit jinak než dnes. Obsah se nemění, mění se jen rozložení.
- Nové typy v AI schématu: starší výstupy je nesmí odmítat a AI je nesmí vymýšlet.
- Záhlaví a zápatí prohlížeče z CSS ovládat nelze, zůstane jen tip.
- Tisk v Safari a Firefoxu dodržuje `break-*` méně spolehlivě. Ověřím hlavně Chrome.

## Testy

- Čisté testy rozdělování: prázdná poslední strana, vazba nadpisu, zalomení, nová strana, nedělit, příliš vysoký blok, staré listy beze změny.
- Rozšíření testů tiskové hustoty a golden HTML pro `page_break` / `spacer`.
- Body, klíč a číslování nové bloky ignorují.
- Prohlížeč: náhled v editoru a tiskový náhled mají shodný počet stran a shodný první blok na každé straně, na 1280 px.

## Pořadí a commity

Část 1 (A+B) → Část 2 (bloky a volby) → Část 3 (jednotný náhled). Každá část zvlášť commit, bez publikace a bez úprav AGENTS.md. Změny v DB nejsou potřeba.
