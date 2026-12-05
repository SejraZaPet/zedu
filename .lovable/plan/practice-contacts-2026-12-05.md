# Kontakty pracovišť – doplnění

Existující firma/pracoviště nemají samostatný telefon/e-mail. `practice_workplace_contacts` má `name`, jediný nerozlišený `contact` a časovou platnost; nemá funkci, oddělený telefon/e-mail ani hlavní kontakt.

Nová tabulka `practice_workplace_contact_details`: školní/pracovištní vazba, jméno, funkce, telefon, e-mail, hlavní kontakt a ukončení platnosti. Více kontaktů, jeden aktivní hlavní (unikátní částečný index). Původní historie se zachová. Nová atomická funkce uloží kontakt a přepne hlavní; nový importní wrapper zavolá původní import beze změny a v jedné transakci uloží kontakty.

RLS: stejné existující autorizující helpery správy zaměstnavatelů; demo/anon bez přístupu. Čtení přihlášeným s autorizací, zápisy pouze novými autorizujícími funkcemi. Žádné změny původních tabulek/funkcí/politik.

Telefon: prázdný nebo českých 9 číslic, volitelně +420, mezery; uložení +420XXXXXXXXX. E-mail volitelný, validace formátu/délky. CSV ponechá staré sloupce a doplní Kontakt jméno;Telefon;E-mail (volitelně Kontakt funkce). Pouze validní telefon smí začít +; jiné vzorce se odmítají. Nové kontakty z importu jsou hlavní. Bez kontaktu se zachová původní import.

SQL se připraví před aplikací, pouze nové objekty. Testy s ROLLBACK bez trvalých testovacích dat. Nasazení ani e-maily se neprovádějí. Přístupový list z kroku 1 zůstává beze změny a kontakty neobsahuje.
Doplňující nové objekty: index složeného FK (nález poradce) a atomická nová funkce `create_practice_workplace_with_contact` pro zvolenou existující firmu. Bez ní by uložení pracoviště a kontaktu mělo riziko částečného zápisu. Žádná změna existující funkce.

## Výsledek ověření
- Hotovo: oddělené kontakty, více osob, jeden aktivní hlavní, ukončení bez mazání; validace telefon/e-mail; form + CSV + šablona + tel/mailto; koncepty nové kontaktní osoby i nového pracoviště a CSV.
- Aplikovány pouze nové objekty migrací 0121 a 0122; původní tabulky/funkce/politiky beze změny. První poradce upozornil na složený FK index; opraven novým indexem v 0122.
- 50 testů ve 4 souborech prošlo, cílený eslint bez chyb, poslední build OK.
- Browser 1280/390: testovací přihlášení se simulovanou školní rolí a všemi zápisy; formulář → ztráta fokusu → remount s telefonem/e-mailem → uložení → tel/mailto → druhý hlavní kontakt → CSV koncept → šablona → import → read-back po reloadu; bez pageerror a vodorovného přetečení.
- Místní PostgreSQL transakce ROLLBACK: nové schema/funkce, role vedení/OV/třídní/demo/anon, izolace oborů a škol, hlavní kontakt, normalizace, serverové odmítnutí neplatného emailu/telefonu/vzorce, atomický import a výběr existující firmy. Použity zjednodušené kopie existujících helperů/politik. Opravy testovacích fixtures rovněž znovu ověřeny. Po testu 0 místních public tabulek.
- Skutečná DB: nová tabulka existuje, RLS zapnuté, anon SELECT false, authenticated přímý INSERT false, kontaktů 0. Skutečný transakční test zastavilo chybějící oprávnění prostředí na is_demo_user před prvním zápisem; tedy plné produkční RLS se zápisy NEOVĚŘENO. Nejsou trvalá testovací data kontaktů.
- Neověřeno: úplná sada projektu, skutečné odesílání (záměrně vypnuté), skutečné vytáčení/mail klient, produkční end-to-end zápisy. Přístupový list ponechán beze změny, neobsahuje nové kontakty ani žákovské kontakty.
- Krok 2 musí adresáta číst z aktivního hlavního kontaktu; neposílá se nic a funkce pro odesílání se nyní nemění.
- AGENTS.md beze změny; bez publikace/nasazení edge funkcí. Dočasný testovací účet vytvořen nástrojem pro prohlížeč a automaticky odstraňovaný platformou po ukončení běhu.
