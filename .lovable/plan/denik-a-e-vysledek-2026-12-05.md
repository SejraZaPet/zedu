# A–E: výsledek 5. 12. 2026

| Bod | Hotovo | Ověřeno | Neověřeno / blokováno |
|---|---|---|---|
| Předchozí více oborů | Dokončen browser | 1280/390, dva obory/save/read-back/odebrání/focus, 63 testů | Skutečné DB UI zápisy simulované |
| A | První serverový guard a bezpečný návrh | 6 testů signatur/MIME/6 souborů/10 MiB, regrese/build | Upload, EXIF/GPS, náhled, bucket/politiky neimplementovány: vyžadují zakázané nasazení nové serverové funkce |
| B | Nová hodnocení 0116, známka+text, historie oprav, školní autor za pracoviště, fronta/filtry, žák vlastní stav a lokální upozornění | Unit, lint/build; ROLLBACK správce/žák/třídní/anon; browser 1280/390 save/read-back/correction/history | Vrácení týdne vyžaduje změnu stávajícího mechanismu, fotografie A; hlavní zvonek nepropojen, celé nové identity/RLS a žákovská nová UI větev neověřeny |
| C | Přehled školy/třídy/žáka, součty hodin, nehodnocené týdny, orientační odchylky, náhled a postupný PDF | 78 cílených testů, lint/build, browser 1280/390, skutečný PDF download/1 strana | Obsah hodnocení v PDF správce unit-ověřen, ne zvlášť browserově; fyzická mobilní zátěž/dávkování neověřeny; schodek plánovaných hodin blokuje chybějící plán hodin |
| D | Pouze návrh bez účtu vs účet provozovny | Dokument, regrese/build | Rozhodnutí Tyny, veřejný endpoint/nasazení, žádné anon právo přidáno |
| E | Osnovy/drafty 7 rolí, zaměstnavatel 1 strana s QR veřejného webu | Načtené QR, PDF 1 strana, regrese/build | Obsahové schválení a snímky, nejde o publikovaný návod |

## Testy a bezpečnost
78/78 cílených testů prošlo; lint dotčených nových souborů i upravených stránek bez chyb, poslední automatické sestavení OK. Celá projektová sada nebyla v tomto kroku znovu spuštěna: předchozích 13 nesouvisejících selhání není tímto nově ověřeno ani opraveno. Manuální typecheck/build nebyly spouštěny podle pravidel prostředí.

DB test hodnocení skončil očekávaným TEST_OK_ROLLBACK. První běh odmítl žáka správně triggerem dříve než RLS; opraveno očekávání testu, žádná opravná SQL migrace. 0116 přidává pouze nové objekty, anon SELECT=false, authenticated UPDATE/DELETE=false, definer search_path=public. Žádné stávající RLS/granty změněny. Kompletní security scan nových objektů a plná role matice nejsou v tomto kroku dokončené.

Po transakčním testu: reviews/weeks/entries 0, class_practice_fields 1, school_staff_roles 22, school_modules 1, shodně s výchozím stavem. Žádná trvalá testovací data, e-mail, účet či deploy. AGENTS.md nezměněn. Simulované browser zápisy nejsou důkazem skutečného DB UI end-to-end; samostatný transakční test ověřil skutečný nový DB tok.

## Rizika a co čeká na Tynu
Povolení nasazení bezpečné upload/náhled funkce (A); schválení úpravy existujících deníkových week/entry mechanismů pro vrácení týdne a atomické odesílání s přílohami; propojení interního zvonku bez e-mailu a bez změny starých dat; rozhodnutí o plánovaných hodinách; výběr F2b a případné povolení veřejného endpointu bez anon tabulkových práv. Návrhy škály známek 1–5 a upload limitů 6/10 MiB lze upravit před provozem.

## Soubory a commity
- 80181503: dokončení více oborů + roadmap + practice-class-fields-browser.py.
- 829d31b2: A guard/test/plán.
- c7a569a4: B 0116, PracticeWeekReviews, PracticeReviewQueue, practice-reviews testy/SQL/browser, stránky/dlaždice.
- f32106c9: C PracticeReports, practice-reports testy/browser/plán.
- 6c235774: D návrh F2b.
- b9f63fd4: E docs/practice-manuals (drafty, jednostránkové HTML, QR).
- Následný samostatný commit: regrese doplnění B/C, stav hodnoceno/upozornění žáka a souhrn (ID v závěrečné odpovědi).

## Kredity
Při kontrole 20:11 UTC zbývalo 86,41 kreditů pracovního prostoru (zůstatek, nikoli příslib ceny). Orientační další práce po schválení: A 20–35, vrácení/zvonek a úplná matice B 15–25, C zátěž/odchylky 10–20, finální snímkové manuály 8–15; celkem přibližně 53–95 kreditů, F2b implementace mimo tento odhad. Skutečná spotřeba závisí na testech a povolené variantě.
