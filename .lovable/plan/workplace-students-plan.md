# Hromadné přiřazování u pracoviště

## Rozsah
Nové RPC pro autorizovaný seznam žáků, přiřazení 1–500 vybraných v jedné transakci a okamžité ukončení. SQL zůstává mimo automatické migrace; testování pouze v izolované místní transakci s ROLLBACK. Žádné změny existujících funkcí, tabulek, RLS, triggerů ani skutečných dat. Bez nasazení.

Žáci se nabízí jen ze stejné školy, skuteční žáci (role user, ne demo/preview), s oborem practice_student_field odpovídajícím pracovišti. Vedoucí OV pouze vlastní obor, třídní vlastní třída, vedení/admin celá škola. Pracoviště i firma musí být aktivní a modul platný. Práva se znovu ověří při zápisu, ne podle klientského seznamu. Čtecí RPC neposkytuje kontakty ani hodnocení zaměstnavatelů.

## Zjištěné překážky, existující objekty k případnému schválení
1. `practice_rotation_validate()` dovoluje UPDATE pouze sloupce ended_at, přepíše jej na now(). Jakékoli zkrácení valid_to odmítne „Historický záznam lze pouze ukončit“. Navíc čtečky ignorují ukončené řádky. Proto nelze věrně přesunout žáka k budoucímu datu a zachovat původní přiřazení až do předchozího dne bez změny existujícího triggeru/čteček. Nové RPC při konfliktu/p_move=true vrátí vysvětlení a neprovede žádnou změnu; tlačítko přesunu nebude předstírat funkční přesun.
2. `my_practice_employer_schools()`, `practice_employer_school()`, politiky pracovišť a `practice_rotation_roster()` dnes neumožňují třídnímu vstup do správy zaměstnavatelů. Nová čtecí a zapisovací RPC podporují třídního jen pro jeho třídy; vstup přes současný zaměstnavatelský panel zůstává blokovaný existujícími právy. Žádná kontaktní/hodnoticí práva třídnímu nepřidávat. Potřebný návrh: samostatný vstup jen pro přiřazování z třídního panelu, nikoli rozšíření čtení kontaktů.

## UI
U pracoviště aktuální počet a Přidat žáky. Dialog s kartami, hledáním bez diakritiky, více třídami, výchozím filtrem bez pracoviště, viditelným výběrem všech, společným datem a předvolbou do konce školního roku. Po zápisu znovu načíst serverová data. Aktuální žáci, potvrzené ukončení, sbalená historie; konfliktní přesun vysvětlit jako zablokovaný. Čtecí počty bez pracoviště po třídě/oboru. Nepoužívat 150 jednotlivých zápisů.

## Testy a rollback
Obor/třída/hledání, výchozí filtr, průnik dat, společný konec období, konflikty, max 500; místní 150 žáků atomicky, role, cizí škola/obor, demo/anon, konflikt bez změn, existující trigger blokuje zkrácení. Browser se simulovanými novými RPC a bez skutečných zápisů. Rollback všech fixture a nových funkcí transakcí; nezasahuje skutečnou databázi. Aktivace nových RPC zůstává neprovedena kvůli zákazu nasazení.