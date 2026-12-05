# D – F2b: návrh bezpečného přístupu provozovny

Pouze návrh. Žádná migrace, funkce, účty, anon oprávnění ani odesílání. Dnešní kopírovatelná příprava pozvánky nepřijímá token a není přihlášení zaměstnavatele.

## Varianta 1 – bez účtu
Školní správce zvolí jednu provozovnu a účel: potvrzení jednoho konkrétního týdne. Jednorázový kryptograficky náhodný token nejméně 32 bytů; databáze drží pouze SHA-256 digest, účel, ID provozovny/týdne, expiraci, vydavatele, čas použití a odvolání. ID/personalizace se neposílají v odkazu. Platnost navržená 24 h pro potvrzení, nové vydání odvolá předchozí token. Existující dlouhé pozvánky nepoužít jako neomezený univerzální přístup.

Odkaz např. https://bezli.cz/praxe/potvrzeni#<nahodny-token>, token v fragmentu, ne query. Stránka jej ihned odstraní z historie replaceState, neposílá analytice, načte až po výslovné akci. Referrer-Policy: no-referrer, Cache-Control: no-store, CSP bez třetích stran; ani token, ani hash do logu. Fragment není důkaz identity: přeposlaný odkaz dává schopnost potvrdit týden tomu, kdo jej drží.

Veřejně dosažitelná edge funkce přijme token v POST. Žádné anon GRANTy na tabulky/RPC. Token ověří server servisním přístupem, ale server nikdy nepřijme ID školy/žáka/SQL od klienta. Odpověď povolí pouze jeden předem navázaný týden, minimum údajů potřebných k potvrzení; žádné fotografie či jiné týdny. Chybné/neplatné/odvolané/spotřebované tokeny vracejí stejnou generickou odpověď. GET/preview žádný token nespotřebuje: ochrana před bezpečnostními skenery odkazů.

Potvrzení atomicky jedním serverovým příkazem: zámek tokenu a týdne, znovu ověřit expiraci a oprávnění, uložit povinný text+známku, consumed_at a důkaz akce v téže transakci. Replay, dvě současná kliknutí a rotace během čtení nesmí vložit dvě hodnocení. Oprava potvrzeného hodnocení novým odděleným tokenem s důvodem a historií, nikoli přepis. Modul po expiraci: potvrzování podle schválené politiky, ve výchozím návrhu jen čtení; rozhodnutí Tyny nutné.

Rate limit navržený: 10 pokusů/min/IP, 5 chybných/min/digest, globální denní pojistka; před servisním dotazem, ne v paměti jedné instance. Neuchovávat surovou IP dlouhodobě, použít rotující HMAC s krátkou retencí. U úspěchu omezit i token, a proto nelze útok obejít IP rotací. Generování školou 10/h/provozovna. Důležité: existující příprava má jiné limity; tento návrh je nezměnil.

## Varianta 2 – účet provozovny
Účet reprezentuje provozovnu, ne kontakt. Více personálních přihlašovacích členství může být bezpečnější než sdílené heslo, ale mění schválený model a vyžaduje rozhodnutí. Pozvánka se jednorázově přijme po ověřeném přihlášení, nové oddělené membership a role. Školní firmy a kontakty nezakládají účet automaticky; žádné heslo v e-mailu/URL, neukládat osobní role do profilu. Přístup pouze provozovna→platné přiřazení žáka→konkrétní týden, bez školních seznamů a známek jiných provozoven; demo nic. Provozovna s více obory není oprávněná na všechny žáky oborů, jen na přiřazené žáky.

Tato varianta umožní opakované potvrzování, správu pracovníků a audit osoby, ale vyžaduje auth, obnovu přístupu, odvolávání, odpovědnosti zaměstnavatele a podporu. Dnes zakázané auth účty se nezaložily.

## Rizika veřejné edge funkce
„Anon endpoint“ není „anon data access“, ale vyžaduje výslovné schválení veřejného endpointu. Servisní klíč je jen serverový; nesmí být v klientu, logu ani odpovědi. Rate limit/SSRF/XSS/request size/CORS/CSRF musí být ověřeny, CORS není autorizace. Únik přes analytics, historii, clipboard, screenshot a přeposlání tokenu zůstává rizikem. PDF může obsahovat osobní údaje; výchozí potvrzovací stránka jej nevrací. Jeden capability link neprokazuje konkrétní kontaktní osobu; souhlas s tím je podmínkou varianty 1.

## Ověřovací plán
Bez trvalých dat: expirovaný/spotřebovaný/odvolaný token, rotace, dvě současná potvrzení, plná škola/obor/provozovna izolace, replay, token o jiné škole, skener GET, rate limit víc instancí, neúspěch bez úniku existence, znovu použitý token, obsah odkazů/logů, blokace demo/školního časovače. Testy s ROLLBACK a pouze vlastní ephemeral soubory. End-to-end vyžaduje pozdější schválené nasazení.

## Rozhodnutí pro Tynu
1. Bez účtu na jeden týden, nebo účet provozovny? Doporučení první pilot bez účtu s výslovně omezeným účelem.
2. Povolit veřejně dosažitelnou edge funkci, ale bez anon tabulkových/RPC práv?
3. Potvrdit 24h platnost a navržené limity; po vypršení modulu zakázat nové potvrzení?
4. Jak prokázat, kdo zastupuje provozovnu, a jak dlouho uchovávat audit/údaje?
5. Schválit nasazení až po kontrolách; žádné e-maily nejsou v tomto návrhu automaticky povoleny.
