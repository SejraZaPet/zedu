# Kontakty pracovišť – doplnění

Existující firma/pracoviště nemají samostatný telefon/e-mail. `practice_workplace_contacts` má `name`, jediný nerozlišený `contact` a časovou platnost; nemá funkci, oddělený telefon/e-mail ani hlavní kontakt.

Nová tabulka `practice_workplace_contact_details`: školní/pracovištní vazba, jméno, funkce, telefon, e-mail, hlavní kontakt a ukončení platnosti. Více kontaktů, jeden aktivní hlavní (unikátní částečný index). Původní historie se zachová. Nová atomická funkce uloží kontakt a přepne hlavní; nový importní wrapper zavolá původní import beze změny a v jedné transakci uloží kontakty.

RLS: stejné existující autorizující helpery správy zaměstnavatelů; demo/anon bez přístupu. Čtení přihlášeným s autorizací, zápisy pouze novými autorizujícími funkcemi. Žádné změny původních tabulek/funkcí/politik.

Telefon: prázdný nebo českých 9 číslic, volitelně +420, mezery; uložení +420XXXXXXXXX. E-mail volitelný, validace formátu/délky. CSV ponechá staré sloupce a doplní Kontakt jméno;Telefon;E-mail (volitelně Kontakt funkce). Pouze validní telefon smí začít +; jiné vzorce se odmítají. Nové kontakty z importu jsou hlavní. Bez kontaktu se zachová původní import.

SQL se připraví před aplikací, pouze nové objekty. Testy s ROLLBACK bez trvalých testovacích dat. Nasazení ani e-maily se neprovádějí. Přístupový list z kroku 1 zůstává beze změny a kontakty neobsahuje.
Doplňující nové objekty: index složeného FK (nález poradce) a atomická nová funkce `create_practice_workplace_with_contact` pro zvolenou existující firmu. Bez ní by uložení pracoviště a kontaktu mělo riziko částečného zápisu. Žádná změna existující funkce.
