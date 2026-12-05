# Kontakty firmy a pracoviště

Původní tabulky i funkce (včetně právě přidané evidence pracoviště) zůstanou beze změny, bez přesunu dat. Nová `practice_employer_contacts` má právě jednu vazbu na firmu/pracoviště a typ firemní spojení/osoba. Všechna kontaktní pole včetně jména jsou volitelná; prázdný formulář není povinný při ukládání pracoviště. Firemní spojení i hlavní osoba mají samostatnou jedinečnost. Historie se ukončuje, nemaže.

Nové autorizující funkce ukládají kontakty a atomický import. Pro pracoviště použijí stávající oborový helper; firemní čtení odpovídá čtení firmy, firemní zápis stávajícímu oprávnění upravovat firmu (všechna její pracoviště). Demo a anon nemají přístup. Firemní kontakt se nikdy nepoužije jako cesta k neveřejným pracovištním osobám.

Nový výběr adresáta: hlavní kontakt pracoviště, jinak firemní e-mail; ne libovolný kontakt firmy. Původní e-mailové funkce se nemění, nic se neodesílá. Nová autorizovaná funkce připraví adresáta pro krok 2. Původní kontakty zůstanou čitelné jako historie.

UI: firemní telefon/e-mail v novém formuláři a detailu, firemní osoby s poznámkou a pracovištní osoby ve dvou oddělených sekcích. Koncepty jsou oddělené podle školy a firmy/pracoviště. CSV nové sloupce, zpětná kompatibilita Telefon/E-mail. SQL nejprve zde jako text, pak aplikace pouze nových objektů. Testy validace, import, fallback, autorizace a rollback; browser 1280/390 se simulací zápisů. Bez deploye/AGENTS.md.
## Výsledek
- Nové schema 0123 aplikováno; původní tabulky/funkce/RLS/data beze změny, bez backfillu. První pokus skončil syntaktickou chybou v podmínce CASE a celý se vrátil; opravený návrh prošel místní transakcí a pak aplikací.
- Firma: firemní spojení, více osob s funkcí/poznámkou, jeden hlavní. Pracoviště: více osob, jeden hlavní. Jméno není povinné; funguje jen telefon i jen e-mail. Původní kontakty ponechány čitelné, původní přísný vstup odebrán pouze z UI.
- Firemní zápis zachovává existující oprávnění upravovat firmu: OV smí zápis jen při oprávnění ke všem oborům jejích pracovišť, společnou firmu jinak upraví vedení. Žádné rozšíření původních práv.
- Pozvánka: nový autorizovaný SQL výběr a UI výběr hlavní osoba pracoviště → firemní e-mail; původní hlavní kontakt pouze při neexistenci nového hlavního. Žádný e-mail se neposílá a přístupový list zůstává beze změny.
- CSV: přesné Firemní telefon; Firemní e-mail; Kontakt jméno; Kontakt telefon; Kontakt e-mail, plus volitelná funkce. Původní Telefon/E-mail nadále přijímány. Atomický import při chybě kontaktních údajů vrací i vznik firmy/pracoviště.
- 56 unit/regresních testů, cílený eslint bez chyb, poslední build OK.
- Browser 1280/390 se skutečnou dočasnou testovací relací a simulovanou školní rolí/zápisy: nové pracoviště s oběma spojeními bez jména, návrat fokusu, remount/obnova konceptu, save/read-back, firemní osoba jen telefon+poznámka, pracovištní osoba jen telefon, fallback na firmu, následná osoba jen e-mail, koncept po reloadu, nová šablona a CSV/read-back; bez pageerror a přetečení.
- Místní PostgreSQL ROLLBACK: XOR vazby, obě úrovně a hlavní kontakty, poznámka, email-only/phone-only, fallback/preference/izolace jiné školy a oboru, firemní zápis OV do společné firmy blokován, třídní/demo/anon blokováni, vzorce a typy validovány, atomický import. Testovací helpery jsou zjednodušené kopie plus skutečný zdroj helperu firmy. Po testu 0 místních public tabulek.
- Skutečná DB ověřena čtením: nová tabulka existuje, RLS zapnuté, anon SELECT=false, přímý authenticated INSERT=false, nových kontaktů 0. Plné produkční RLS se zápisy nadále neověřeno kvůli chybějícímu oprávnění testovacího připojení (předchozí běh); produkční zápisy se neprováděly.
- Neověřeno: úplná sada projektu, skutečný mail/tel klient, ostré odesílání kroku 2, produkční end-to-end zápisy. Bez nasazení, reálných e-mailů a zásahů do AGENTS.md. Dočasný testovací auth účet spravuje/odstraní platforma po běhu.

### Soubory
`src/lib/practice-contacts.ts`, jeho testy, `practice-employers.ts`, `PracticeContactFields`, `PracticeEmployersManager`, nový `EmployerContactsPanel`; nové SQL 0123 a automatické typy; tři nové testy `practice-dual-contacts-*`; plán a roadmap.
