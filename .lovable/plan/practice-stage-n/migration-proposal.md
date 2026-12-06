# Etapa N – návrh minimální migrace

## Rozsah

1. `practice_diary_entries` dostane `absent boolean NOT NULL DEFAULT false`. Všechny existující řádky zůstanou běžnými zápisy; migrace je neaktualizuje.
2. Původní kontrola `time_to > time_from` se nahradí kontrolou `(absent AND time_to = time_from) OR (NOT absent AND time_to > time_from)`. Generované `hours` zůstává beze změny, proto nepřítomnost s shodnými časy vrací 0 hodin.
3. `practice_diary_entry_validate` zachová identitu, zámek týdne, den v týdnu, aktivní praxi, plánovaný turnus/svátky i pracoviště. Přidá zákaz koexistence nepřítomnosti s jakýmkoli jiným zápisem žáka v týž den. Překryv se počítá jen mezi běžnými zápisy.
4. `practice_diary_week_validate` při žákovském odeslání použije existující `practice_diary_day_planned` a vyžádá záznam pro každý plánovaný den týdne. Nedochází k duplikaci rozvrhu v SQL. Neprázdný týden zůstává povinný; nepřítomnost je platný záznam a týden samotných nepřítomností projde.
5. `practice_portal_command` vrátí u každého dne také `absent`. Potvrzení nadále porovná přesný součet hodin, ale nově povolí součet 0, aby šel potvrdit/vrátit i týden samotných nepřítomností. Související kontrola `practice_portal_confirmations.confirmed_hours` se změní z `> 0` na `>= 0`; existující potvrzení podmínku stále splňují. Ostatní podmínky přístupu a potvrzení zůstávají.
6. `practice_diary_attendance` vrátí navíc `absent boolean`; existující sloupce a autorizace se nemění. Nepřítomnost tak není nutné vyřazovat a třídní omezený přehled ji může bezpečně odlišit od práce.

RLS, GRANTy tabulek, existující řádky, přílohy, oficiální docházka P/N/O, hodnocení a ostatní funkce se nemění. Nový sloupec zdědí existující oprávnění tabulky.

## Rollback

`rollback.sql` je pouze nepřeložený návratový skript a nespouští se. Nejprve se zablokuje, pokud existuje jakýkoli řádek `absent=true`, aby rollback nikdy nesmazal zaznamenanou nepřítomnost. Teprve potom by obnovil původní funkce, kontrolu času a odstranil nový prázdný sloupec.

## Ověření před použitím

- Aktuální kontrola je `practice_diary_entries_check CHECK (time_to > time_from)`.
- Hodiny jsou generated z rozdílu časů, shodné časy proto dají 0.
- Aktuální validační trigger a RPC odpovídají fragmentům použitým v návrhu.
- Serverová úplnost používá existující `practice_diary_day_planned`, nikoli novou kopii turnusů.
