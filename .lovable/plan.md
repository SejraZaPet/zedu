# Pomalá dotyková odezva (iPad/telefon) – analýza a plán

Pouze analýza z kódu; nic se neimplementuje, žádné nasazení, DB/RLS/SQL ani AGENTS.md.

## Co jsem zjistila v kódu

1. Dotyk
- `index.html`: viewport `width=device-width, initial-scale=1.0` – správně, bez zákazu zoomu.
- Globální CSS nemá `touch-action: manipulation` ani `-webkit-tap-highlight-color` (nic v `src/index.css` ani Tailwind konfiguraci).
- Ovládací prvky viditelné jen při hoveru (`opacity-0 … group-hover:opacity-100`) v 9 souborech, mj. `SlideCanvas.tsx` (lišta bloku, úchyt přetažení), `MediaLibraryGrid.tsx` (menu položky), `TeacherTextbooksManager.tsx`, `TeacherLessonPlans.tsx`, `TeacherDashboard.tsx`, `StudentTextbookDetail.tsx`, `InsertSectionSlot.tsx`. Na iOS Safari první klepnutí na takový prvek často jen „zapne hover“ a akce proběhne až druhým – odpovídá „musím kliknout dvakrát“.
- Radix `Tooltip` ve 14 souborech; `HoverCard` existuje jen jako UI komponenta. Tooltip na dotyku sám akci neblokuje, ale obalená tlačítka mohou první klepnutí spotřebovat na otevření tooltipu – ověřit.
- Dnešní nález s košem (výběr prvku na pointerdown otevřel panel) je stejný typ chyby; opraveno jen v SlideCanvas.

2. Hlavní vlákno a načítání
- `src/App.tsx` importuje 95 stránek napřímo, žádné `React.lazy` – celý kód (editory, PDF, PPTX, grafy) se stahuje a parsuje při startu. Na iPadu to zpomaluje první interakce.
- Velké editory: `WorksheetEditor.tsx` 4 830 řádků, `SlideCanvas.tsx` 2 709, `PresentationEditorDialog.tsx` 1 441; v SlideCanvas 0× `memo`. Každá změna stavu editoru (výběr bloku, psaní) překreslí celé plátno včetně všech bloků.
- `new QueryClient()` bez nastavení → výchozí `refetchOnWindowFocus: true`; na iPadu přepnutí aplikací/klávesnice spouští refetch všech dotazů.
- `.channel(` (realtime) ve 13 souborech – zkontrolovat, zda se v editorech neodebírají zbytečně.
- `backdrop-blur` ve 23 souborech, framer-motion se nepoužívá. Blur na velkých plochách je na iPadu drahý.
- Velikost bundlu jsem nezměřila (v plan módu nespouštím build); měření je krok 1 etapy C.

3. Dvojklik
- 282 tlačítek už má `disabled={saving|busy|loading}`, ochrana tedy často existuje. Chybí ale okamžitá vizuální odezva při stisku (`:active`) a u části async akcí spinner; konkrétní místa bez ochrany vypíšu v etapě A grepem `onClick={async`.

## Měření (bez třetích stran)
- Real-visitor web vitals už sbírá Lovable analytika (`web_vitals`, INP p75 podle stránky) – před a po opravě porovnat INP na `/ucitel/*`.
- Volitelný debug režim (`?perf=1` / localStorage): `PerformanceObserver` pro `longtask` a `event` (doba zpracování klepnutí) jen do konzole, nic se neodesílá.

## Etapy

A) Bezpečné rychlé výhry
- Globálně `touch-action: manipulation` pro `button, a, [role=button], input, select, label, summary`; `-webkit-tap-highlight-color: transparent` + jednotný `active:` styl tlačítek (scale/ztmavení) v `button.tsx`.
- Hover-only ovládání: na `@media (hover: none)` zobrazit trvale (nebo po výběru prvku) – 9 souborů výše.
- Tooltip na dotyku neotevírat při klepnutí (jen dlouhý stisk / vypnout na `pointer: coarse`).
- Riziko: změna vzhledu (trvale viditelné ikony), jinak nízké. Test: Playwright s `hasTouch`/`isMobile` klepnutí = akce napoprvé; snapshot žádný.

B) Lokální optimalizace editorů
- `React.memo` na blok slidu a položku listu, stabilní callbacky (`useCallback`), oddělení stavu výběru od dat snímku.
- QueryClient: `refetchOnWindowFocus: false`, rozumné `staleTime`.
- Omezit `backdrop-blur` na malé prvky; obrázky `loading="lazy"` v knihovnách.
- Riziko: zastaralé zobrazení po memoizaci, chybějící aktualizace dat po návratu do aplikace. Test: stávající testy editorů + nové na úpravu bloku/undo; ruční profil v Chrome (CPU 4× zpomalení).

C) Code-splitting a větší refaktory
- Změřit build (velikost entry chunku), pak `React.lazy` pro stránky kromě úvodní, `Suspense` kolem `Routes`; těžké knihovny (PPTX, PDF, grafy, canvas) dynamicky.
- Případně rozdělit WorksheetEditor/SlideCanvas.
- Riziko: bliknutí při přechodu, chyby načtení chunku po nasazení nové verze (řešit reloadem). Test: build, procházka hlavních tras, porovnání INP/LCP.

## Co potřebuji od Tyny
- Konkrétní obrazovku a tlačítko (ideálně video), zařízení a verzi iPadOS/iOS, Safari vs. přidaná na plochu.
- Zda je pomalost jen v editorech, nebo všude; zda se zhoršuje s délkou práce (velká prezentace/list).
- Zda první klepnutí „nic neudělá“ (hover problém) nebo akce přijde se zpožděním (výkon).

## Co lze bez schválení DB/SQL
Vše výše je čistě frontend; žádná etapa nevyžaduje změnu databáze, RLS ani SQL. Etapa A je nejbezpečnější a lze ji udělat jako první.
