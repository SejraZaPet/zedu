# Etapa K – výsledek

## Migrace
`0139_practice_student_workplace_info.sql` přidala pouze STABLE SECURITY DEFINER funkci `my_practice_workplace_info(uuid)` s `search_path=public`. Vrací název/adresu pracoviště, firmu, aktuální odpovědnou osobu a platnost vlastního aktivního přiřazení. Kontroluje členství, modul, aktivní praxi, demo vyloučení a pražské datum. Kontakt vybírá z původních kontaktů podle platnosti a pořadí `valid_from`, `created_at`, `id`. EXECUTE mají jen `authenticated` a `service_role`; `public` a `anon` nemají. RLS, tabulky ani existující data se nezměnily. Rollback je v `rollback.sql`.

## UI
- Žák vidí kartu Moje pracoviště, adresu, odpovědnou osobu a telefonní/e-mailový odkaz; kontakt je také u volby nepřítomnosti. Chyba načtení neblokuje deník.
- Škola má formulář původní odpovědné osoby s přesným vysvětlením viditelnosti. Pracoviště s aktuálně přiřazenými žáky bez platného kontaktu má pill v seznamu i detailu.
- PDF a portál pracoviště se nezměnily; žádné automatické zprávy se neodesílají.

## Ověření
- 84/84 testů (2 nové + 82 regresních), typy, ESLint, `git diff --check`, build OK.
- Skutečná RPC pod dočasným nepřiřazeným účtem: HTTP 200, `data: []`, bez chyby.
- Browser 1280/390: žákovská karta, kontakt u dnů a `tel:` odkaz; školní pill, detail a formulář. Bez vodorovného přetečení. Odpovědi pro UI byly lokálně zachycené; ostré zápisy se neprovedly.

## Neověřeno
- Rollback test RPC pod identitou přiřazeného žáka, cizího žáka a demo uživatele: nástroj pro vydání relace konkrétního účtu vyžadoval schválení. `rpc-test-template.sql` je připraven.
- Skutečné kliknutí Uložit odpovědnou osobu nebylo provedeno, aby se neměnila ostrá data.
- Samostatné komponentní Vitest testy nemohly naběhnout kvůli chybějícímu nativnímu `canvas.node`; čisté UI funkce prošly Node testy a obrazovky prošly browserem.

Kredity při poslední kontrole: 57,65. Bez publikace/deploye a úpravy AGENTS.md.
