# Etapa N – výsledek

## Použitá migrace

Návrh `migration.sql` je bajtově shodný s použitou `drizzle/migrations/0138_practice_diary_absence_and_complete_week.sql`.

- Nové `practice_diary_entries.absent boolean NOT NULL DEFAULT false`; existujících 5 řádků se migrace nedotkla a všechny zůstaly `absent=false`.
- Kontrola času: nepřítomnost vyžaduje shodné časy, běžný zápis `time_to>time_from`; generated hours dává nepřítomnosti 0.
- Validační trigger zachovává všechny původní podmínky, zakazuje koexistenci nepřítomnosti s jakýmkoli jiným zápisem žáka v týž den a počítá překryv jen u běžných zápisů.
- Odeslání týdne používá existující `practice_diary_day_planned`; chybějící plánovaný den zabrání odeslání. Neprázdný týden a týden samotných nepřítomností jsou kompatibilní.
- `practice_diary_attendance` vrací navíc `absent boolean`, se stejnou autorizací.
- Portálové JSON denní zápisy obsahují `absent`. `practice_portal_confirmations.confirmed_hours>=0` a portálová funkce nepovažuje 0 hodin za chybu; přesná shoda součtu zůstává povinná.
- RLS, tabulková oprávnění, existující data, přílohy a oficiální P/N/O se neměnily.

`rollback.sql` není spuštěný. Obsahuje pojistku, která rollback zablokuje při jakémkoli `absent=true`, aby nemohlo dojít ke ztrátě nepřítomností.

## Ověřeno

- 55/55 souvisejících testů; typová kontrola, ESLint a build.
- Rollbackovaná transakce na skutečné DB: nulové hodiny, neplatný čas nepřítomnosti, oba směry zakázané koexistence, původní překryv a uložení potvrzení s 0 hodinami. Po rollbacku 0 testovacích firem a 0 testovacích zápisů.
- Definice funkcí po migraci: serverová úplnost používá existující plánovací funkci, attendance i portál obsahují absent a portál neobsahuje původní zákaz `total<=0`.
- Browser s dočasně schváleným žákem a lokálně zachycenými odpověďmi: běžný den 8 h, nepřítomnost s důvodem, 2 z 5 dnů, zakázané odeslání a seznam 3 chybějících dnů; 1280/390 px, bez přetečení/pageerror a bez zápisu deníku.
- Editor: nepřítomnost skryje čas/fotky, ukládá 00:00–00:00 a umožní návrat. Uložené nebo vybrané fotky přepnutí blokují hláškou „Nejdřív odeber fotky dne.“
- Report/PDF model: nepřítomnost je „Nepřítomen“, není v hodinách ani odpracovaných dnech a má samostatný počet. Portál a kontrola zobrazují důvod bez hodin. Omezený třídní přehled ukazuje jen hodiny a počet nepřítomností; P/N/O se nemění.

## Neověřeno / omezení testovací role

Omezená rollbackovací role `sandbox_exec` nemá právo UPDATE týdne ani EXECUTE servisní `practice_portal_command`. Proto nebyl na skutečné DB spuštěn kompletní příkaz odeslání týdne ani příkaz potvrzení pracovištěm; byly ověřeny jejich použité definice, povolené databázové kontroly, přímé uložení nulového potvrzení a čisté funkce. Nebyla použita žádná změna ostrých dat k obcházení tohoto omezení.

Mazání uložených fotek stále neexistuje. Pokud už den fotky má, nepřítomnost se zablokuje podle zadání; návrh mazání zůstává v etapě Ž2 ke schválení.
