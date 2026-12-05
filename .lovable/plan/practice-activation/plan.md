# Aktivace nových objektů – 5. 12. 2026

Výslovně schválená aktivace, bez publikace aplikace, bez úprav AGENTS.md a existujících DB objektů/dat.

1. Před aplikací každého návrhu porovnat CREATE cíle s katalogem. Existující kontakty a obory pouze ověřit, nikdy CREATE OR REPLACE.
2. Portál: aplikovat původní schema.sql se zachovaným SQL (porovnání po aplikaci): šest nových service-only tabulek a practice_portal_command. ALTER TABLE ENABLE RLS a UPDATE v těle funkce se týkají výhradně právě vytvářených portálových tabulek; žádný přímý zápis do starých týdnů/hodnocení.
3. Hromadné přiřazení: tři dosud neexistující funkce z functions.sql. INSERT do practice_placements je schválené provozní chování, nikoli migrace dat. practice_end_workplace_student NEAPLIKOVAT: obsahuje UPDATE existující practice_placements, který nejnovější pokyn výslovně požaduje vypsat a zastavit. Existující schéma, triggery a granty zůstávají beze změny. Přesun konflikt bezpečně odmítá.
4. Zkontrolovat RLS, role/granty a EXECUTE veřejných rolí; poradce pouze na nové objekty.
5. PRACTICE_PORTAL_PEPPER musí zadat Tyna do Nastavení projektu → Secrets: nástroj requires_secure_form v tomto prostředí není dostupný. Negenerovat ani nevyžadovat hodnotu v chatu. Do jeho existence nepřesouvat server do automaticky nasazované složky.
6. Ověřit skutečnou DB v rollback transakci, pokud nástroj dovolí přepnutí identity a volání funkcí. Nezaměňovat místní fixture za ověření skutečné DB. Neprovádět trvalé testovací zápisy bez ověřitelného úklidu.

## Propojení potvrzení – pouze text, neimplementovat
Později samostatně schválit změny čteček fronty, žákovského hodnocení a PDF tak, aby četly practice_portal_confirmations. Nedopisovat do practice_diary_weeks ani practice_week_reviews; sjednotit stav/autoritu a historii oprav až v samostatném návrhu.

## Bezpečný postup zpět – pouze text
Před aktivací serveru nová schema neobsluhuje veřejné požadavky. Při problému portál neaktivovat; ponechat nové prázdné objekty bez klientských práv. Žádné DROP ani změny existujících objektů automaticky nespouštět. Po aktivaci serveru zastavit veřejné obsluhování a provést nový schválený návrh; nikdy neměnit pepper již použitých přístupů bez řízeného zrušení/obnovy.

## Drobné opravy právě vytvořených objektů
Skutečný rollback odhalil, že profiles nemá full_name. Opravuje se výhradně practice_portal_command nově vytvořená touto aktivací: čtení jména z first_name + last_name. Žádná změna profiles. Přesný návrh v portal-name-fix.sql před migrací. Transakce s chybou vrátila všechny testovací řádky.
