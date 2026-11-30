# Aktivita v pracovním listu z jedné nebo více lekcí – analýza a návrh

Jen návrh. Kód, databáze, RLS, SQL ani AGENTS.md se nemění, nic se nenasazuje.

## A) Co dnes existuje (ověřeno čtením kódu)

- **Editor listu** (`pages/WorksheetEditor.tsx`) nabízí aktivity třemi cestami: paleta typů (`insertItem`/`addItem`), převzetí hotové aktivity z lekce (`addItemFromLessonActivity`, ř. ~1087) a dialog `CreateFromLessonDialog` (ř. ~3414, „z lekce“).
- **`CreateFromLessonDialog`** (`components/activities`): výběr **jedné** lekce (`LessonFinder`, `lessonId: string`) a v ní zaškrtnutí částí (`selected` = ID částí); režim „lekce / vlastní materiál / obojí“ přes `useSourceBundle` (jednotný vstup: text, soubor, foto) a `combineLessonAndOwn`. Lekce se načítají přes `loadTeacherSourceLessons` a před odesláním se znovu ověří `isAllowedSourceLesson`. Výsledek je návrh s náhledem a potvrzením „zkontrolováno“; uloží se až vložením do listu (přes `updateSpec`).
- **`LessonSourcePickerDialog`** (`components/admin/block-editors`, 444 ř.): umí **víc lekcí** i jednotlivé části, výběr po skupinách, počítadlo „Použít obsah (N)“. Používají ho `ActivityBlock`, `SummaryBlock`, `QuickGameDialog`, `ActivityWizardDialog`; **v editoru listu použitý není**. Text slepí a nad `MAX_AI_SOURCE_CHARS = 6000` ho **usekne** (vrací jen příznak `truncated`) – to je v rozporu s pravidlem „bez tichého zkrácení“ ze `source-bundle.ts`.
- **Limity textu** (`lesson-ai-source.ts` → `aiTypeLimits`): kartičky a doplňovačka 6 000 znaků, ostatní typy (kvíz, přiřazování…) 14 000. `sourceText` dnes ořezává `slice(0, limit)` bez upozornění. Jednotný vstup: max 10 zdrojů, 6 fotek, 4 soubory (`SOURCE_LIMITS`).
- **Generování**: kartičky/doplňovačka → edge `generate-activity-content` (model z `_shared/ai-models.ts`, ještě sám ořezává na 6 000, demo přes `demoAiGuard`); ostatní typy → `generate-lesson-quiz`. Jedno volání = jedna rezervace demo kvóty.
- **Metadata zdroje**: `LessonAiSource` = **jedna** lekce (`lessonId`, `lessonSource`, `sectionIds`, `textHash`, `createdAt`). Ukládá se do JSON specifikace listu, takže pro víc lekcí stačí rozšířit JSON, bez změny DB.
- **Rozpor k rozhodnutí**: paměť projektu říká „AI jen z lekcí, jejichž autorem je učitel“, ale současný `loadTeacherSourceLessons` (podle AGENTS.md) nabízí i kopie, katalog předmětu a demo ukázku. Nové rozšíření by mělo použít stávající loader; Tyna potvrdí, která pravidla platí.

## B) Návrh UI

Rozšířit **stávající `CreateFromLessonDialog`** (ne nový dialog, ne `LessonSourcePickerDialog`), protože už má náhled, kontrolu zdroje a jednotný vstup:

```text
Nová aktivita z lekcí
 1 Typ aktivity      [Kvíz ▾]  Počet [5]
 2 Zdroj             (•) Z lekcí  ( ) Vlastní materiál  ( ) Obojí
   [Hledat lekci…           ]   Vybráno: 3 lekce · 7 částí
   ☑ Zadělávání (7. roč.)   ▸ části: ☑ Úvod ☑ Postup ☐ Shrnutí
   ☑ Kynuté těsto           ▸ …
   Délka zdroje: 9 800 / 14 000 znaků  ▓▓▓▓▓▓░░
 3 [Navrhnout]  → náhled → ☑ Zkontroloval(a) jsem → [Vložit do listu]
```

- Vícenásobný výběr lekcí; vybrané zůstávají i při hledání (filtrování nemění výběr, `picker-search.ts`); nahoře souhrn a štítky vybraných s ✕.
- Rozbalení lekce = výběr částí (dnešní chování); zaškrtnutí lekce = všechny části.
- Na položce listu se zobrazí štítky „Z lekcí: Zadělávání, Kynuté těsto“ a tlačítko „Změnit zdroj a navrhnout znovu“. Dialog se otevře s předvybranými lekcemi a částmi; nový návrh nahradí obsah až po potvrzení a starý zůstane, dokud učitel nepotvrdí.
- Na 390 px pod sebou, oblasti klepnutí min. 44 px.

## C) Více lekcí a limit textu

- Žádné tiché zkrácení. Ukazatel délky se počítá podle typu aktivity (6 000 / 14 000). Při překročení se tlačítko Navrhnout zablokuje s textem: „Vybraný obsah je delší, než AI zvládne najednou (X / Y znaků). Odeberte některé části nebo lekce.“
- Volitelná pomoc: tlačítko „Vzít z každé lekce rovným dílem“, které ořízne každou lekci na stejný podíl a celé to výslovně ukáže v náhledu zdroje. Rozdělení na víc generování nenavrhuji, protože by stálo víc rezervací.
- Zdroj se skládá s nadpisy lekcí (`## Lekce: …`), aby AI i učitel věděli, odkud otázka pochází.
- AI jen navrhuje: nic se neuloží bez náhledu a potvrzení. Na položce zůstává štítek „AI generováno“ (EU AI Act).
- Edge funkce dnes ořezávají samy (`slice`). Stačí, aby klient vždy poslal text v limitu. Serverovou změnu dělat nemusíme.

## D) AI limit, demo, chyby

- Jedno klepnutí na Navrhnout = jedno volání = jedna rezervace bez ohledu na počet lekcí. Dvojí klepnutí blokuje `busy` a počitadlo `generation`.
- V demu platí `demoAiGuard` beze změny, k tomu kvóty položek ze schváleného plánu. Při vyčerpání se zobrazí stávající hláška a zůstane ruční tvorba.
- Chyby: 402 a 429 rozlišit (už je hotovo v etapě 0 vstupu souborů). Pokud lekce mezitím zmizela, zobrazit „Lekce … již není dostupná jako zdroj“, odebrat ji z výběru a zbytek ponechat. Pokud je textu málo (pod 40 znaků), nabídnout přidání částí. Při síťové chybě nabídnout „Zkusit znovu“ a výběr zachovat.

## Technické detaily

- `LessonAiSource` rozšířit zpětně kompatibilně: přidat volitelné `lessons?: {lessonId, lessonSource, sectionIds}[]`, přičemž `lessonId` = první lekce, aby staré čtení dál fungovalo. `textHash` zůstává jeden pro celý zdroj.
- Nová čistá funkce `multiLessonSourceText(lessons, selection, limit) → {text, length, over, perLesson}` v `lesson-ai-source.ts`, beze `slice` naslepo.
- Stav dialogu: `selection: Record<lessonId, sectionId[]>` místo `lessonId` + `selected`. Kontrola `isAllowedSourceLesson` proběhne pro každou lekci před odesláním.
- Opětovné generování: předvyplnit z `item.source`. Starý tvar s jednou lekcí převést na `lessons[0]`.
- `LessonSourcePickerDialog` zůstane, jak je. Jeho tiché zkrácení je samostatný nález, který lze opravit později.
- Bez změny DB, RLS i edge funkcí.

## E) Rizika, testy, etapy

Rizika: rozdíl mezi pravidly „jen vlastní lekce“ a současným loaderem; nedostatečně kontrolovaný návrh z mnoha lekcí; přepsání ručně upravené aktivity při opětovném generování (proto potvrzení a ponechání původní verze); staré položky s jednou lekcí.

Testy:
- `multiLessonSourceText`: pořadí, nadpisy lekcí, `over` při překročení, nic se tiše nezkrátí, varianta „rovným dílem“.
- Převod `LessonAiSource`: starý tvar → nový a nový → `lessonId` = první lekce.
- `CreateFromLessonDialog.test`: výběr se při hledání zachová, počítadlo, zablokování nad limitem, jedno volání při dvojím klepnutí, zmizelá lekce.
- Prohlížeč (mock AI, 390×844 a 1280×800): 3 lekce, generování, náhled, vložení, štítky a opětovné generování.

Etapy:
1. Vícenásobný výběr lekcí a částí, ukazatel délky a zablokování, jedno generování, štítky zdroje.
2. Opětovné generování z položky s předvyplněným výběrem.
3. Kombinace s vlastním materiálem napříč více lekcemi a volba „rovným dílem“.
4. Volitelně: oprava tichého zkrácení v `LessonSourcePickerDialog`.

## Co potřebuji od Tyny rozhodnout

1. Ze kterých lekcí smí AI tvořit: jen vlastní lekce učitele (podle paměti), nebo i kopie a katalog předmětu (podle současného kódu)?
2. Kolik lekcí najednou? Návrh: max 5.
3. Při překročení limitu jen zablokovat, nebo nabídnout i „rovným dílem“?
4. Má opětovné generování nahradit aktivitu, nebo vložit novou vedle původní?
5. Mají se štítky zdroje zobrazovat žákům, nebo jen učiteli?
