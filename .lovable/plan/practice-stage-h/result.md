# Etapa H – výsledek

## Migrace 0140
`0140_practice_review_not_graded_optional_text.sql` přidala `not_graded` do školních hodnocení i portálových potvrzení. `grade` je buď 1–5 bez N, nebo NULL s N; prázdná volba i obojí zároveň jsou zakázané. Slovní hodnocení může být prázdné, délka zůstává nejvýše 10 000 znaků. Portálová RPC předává a vrací N. Trigger oprav, append-only historie, RLS a existující řádky se nezměnily. Rollback a jeho ochrana proti ztrátě N jsou v `rollback.sql`.

## UI a přehledy
- Škola i portál: 1, 2, 3, 4, 5, N; žádná výchozí volba a prázdný text je platný. Hotové N a chybějící text jsou srozumitelně označené také ve sdíleném žákovském zobrazení.
- Export rozlišuje N; průměr číselných známek N ignoruje. Přehled nově odděluje „Zatím nehodnoceno (čeká)“ a „Potvrzeno s N“. Třídní zobrazení se nezměnilo.
- Portálová edge funkce byla změněna pouze ve zdroji, nebyla nasazena.

## Ověření
- 26/26 relevantních Vitest testů a 10/10 Deno bezpečnostních testů; typy, ESLint, diff check a build OK.
- Rollbackovaný DB test portálu: N s prázdným textem a 0 h prošlo; 0, 6 a grade 3 + N byly zamítnuty. Původní portálový řádek zůstal grade 2, not_graded false a stejná délka textu. Po rollbacku 0 nových N řádků.
- Browser 1280/390: školní N bez textu, povinný důvod opravy a append-only historie; portálová povinná volba, šest cílů v jednom řádku, 48 px výška a hotové N/Bez slovního hodnocení. Bez přetečení a pageerror. Odpovědi byly zachycené, žádný ostrý zápis.

## Neověřeno / omezení
- Školní transakční test se zastavil na `permission denied to set role "authenticated"` před vložením hodnocení. Plný rollback SQL se zastavil na `permission denied for schema public` při obnovení funkce; oba soubory jsou připravené pro privilegované spuštění. Privilegovaný portálový DB test prošel.
- Skutečné odeslání změněné portálové edge funkce nebylo ověřeno, protože se nenasazovala.
- Existující test `practice-limited-diary.test.ts` má nesouvisející staré očekávání klíčů bez `absences` z etapy N; etapa H jej neměnila. Ostatní relevantní testy prošly.

Kredity: 48,45. Bez publikace/deploye, mazání, změn existujících dat a AGENTS.md.
