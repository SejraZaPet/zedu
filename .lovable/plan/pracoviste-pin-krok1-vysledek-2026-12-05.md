# Krok 1 – výsledek bez nasazení

## Změněno
- `/praxe/pozvanka` již existuje v náhledu, mimo přihlášení a veřejného asistenta, s noindex/nofollow/noarchive. Fragment se načte a odstraní z adresního řádku před požadavky. Publikovaný web se nemění.
- PIN, souhlasy, vlastní žáci aktuálního přiřazení, jejich týdny/docházka/popisy, povinná známka 1–5 + slovní hodnocení + jméno potvrzující osoby, potvrzení vypočtených hodin, jednorázový zámek, odhlášení a obnova krátkodobé relace po reloadu.
- Škola: A4 list s QR a PINem dostupným jen při generování, stav, potvrzené zrušení přístupu a všech relací. E-mail zůstává vypnutý.
- Serverový zdroj mimo automaticky nasazovanou složku; nové SQL pouze jako soubor. Šest nových service-only tabulek + atomická funkce. Tabulky RLS, bez anon/authenticated práv; HMAC, podepsané relace, uložený hash nonce; nepoužitá pozvánka 14 dnů, 5 chybných PINů → zámek 10 minut, nečinnost 30 minut. Síťový limit 30 veřejných operací/minutu.

## Ověřeno
| Oblast | Výsledek |
|---|---|
| Unit/regrese | 40 testů: portál, zaměstnavatelé, deník a hodnocení |
| Deno | 17 testů včetně předchozích helperů, Deno check vstupu funkce |
| SQL | PostgreSQL 17 v izolované místní DB, BEGIN/ROLLBACK; PIN a lock, expirace, A nevidí B, demo žák/škola nic, odebrané členství nic, module expiry, odlišný nonce, přepočet hodin, replay potvrzení, odhlášení, zrušení, RLS a chybějící práva anon/authenticated, service_role volání |
| Browser 1280/390 | Skutečně běžící nový handler + SQL proti místní rollback transakci, požadavky aplikace přesměrovány pouze místně; pozvánka → chybný/správný PIN → A bez B/demo → detail → potvrzení 4 h/známky/jména → read-back po reloadu → zámek → odhlášení |
| Škola 1280/390 | Přihlášená školní stránka, seznam nahrazen místními fixture daty; generování nových přístupů pouze místně, QR/PIN, skrytí PINu, zrušení, vypnuté e-maily; tiskový dokument A4/QR bez žáků ověřen zachycením tisku |
| UI/kód | Bez pageerror nebo vodorovného přetečení, snímky zkontrolovány; lint změněných souborů a automatické sestavení OK |
| Úklid | Místní transakce vráceny; ověřeno 0 tabulek v místní public. Žádné skutečné školní zápisy, účty, e-maily nebo nasazení. AGENTS.md beze změny |

## Neověřeno / blokátory
- Ostrý odkaz na publikované doméně stále může vracet 404: není publikována nová stránka. Skutečný endpoint ani nové schema nejsou nasazené. Náhled bez místního testovacího přesměrování zobrazí, že přístup zatím není aktivován.
- SQL/RLS nebylo spuštěno proti Lovable Cloud: migrační nástroj aplikuje změny trvale, nikoli pouze uvnitř rollback testu. Ověření proběhlo na místních strukturálních fixture tabulkách, nikoli na úplné kopii všech existujících triggerů/RLS.
- Pro provoz chybí `PRACTICE_PORTAL_PEPPER` a aktivace nových objektů/funkce; skutečná nasazená validace školního JWT není browserem ověřena. Unit test zákaz neoprávněného školního volání ověřuje.
- Staré odkazy z `prepare_practice_workplace_invitation` neobsahují novou PIN evidenci a nebudou přijaty. Existující pozvánky nebyly migrovány ani změněny.
- Fyzická tiskárna, skenování QR telefonem, úplná sada projektu, formální a11y audit, souběžná zátěž a produkční gateway síťové hlavičky neověřeny.

## Existující objekty – vypsáno, nezměněno
`practice_workplace_invitations`, `prepare_practice_workplace_invitation`, `practice_diary_weeks`, `practice_diary_week_validate`, `practice_week_reviews`, `practice_week_review_validate`, `my_practice_review_queue` a existující žákovské/PDF čtečky. Nová potvrzení se do nich nepromítají; v tomto kroku jsou viditelná pouze v novém portálu. Propojení nebo změnu těchto objektů jsem neprovedl.

## Rizika
- SessionStorage je přístupný JavaScriptu; ochrana proti XSS zůstává zásadní. Ukládá se pouze podepsaná krátkodobá relace, nikoli PIN, jméno, hodnocení nebo pozvánka. Server ověřuje hash nonce i okamžité odvolání.
- Síťový limit používá HMAC první adresy z gateway hlavičky; její důvěryhodnost a sdílené sítě musí být ověřeny při nasazení. Velké školy mohou vyžadovat doladění/paging (200 přiřazení, 60 týdnů).
- Retence auditních/pokusových řádků a opravy hodnocení patří do dalšího kroku; v tomto kroku se žádná historie nemaže.
- Souhlas je zaznamenán verzí a časem aktivace; obsah zvláštních zaměstnavatelských podmínek je potřeba zkontrolovat před ostrým použitím.

## Soubory
`src/App.tsx`, `src/pages/PracticeWorkplaceInvitation.tsx`, `src/lib/practice-portal.ts`, `src/lib/practice-portal.test.ts`, `src/components/practice/PracticeWorkplaceAccess.tsx`, `src/components/school/PracticeEmployersManager.tsx`, `src/test/practice-portal-browser.py`, `src/test/practice-portal-school-browser.py`, `roadmap.md`; plán a návrhy v `.lovable/plan/practice-portal/` (schema, server, tests, local fixtures).

## Kredity
Poslední naměřený zůstatek 30,44. Od prvního měření v tomto běhu 34,24 ubylo 3,80; to není celková spotřeba požadavku, první měření bylo až během práce a zúčtování může doběhnout. Přesnou konečnou cenu požadavku nástroj v tomto běhu neposkytl.