# Více oborů Vedoucího OV – výsledky 5. 12. 2026

## Změna
Seznam učitelů se šesti zaškrtávacími obory, aktuální odznaky a historie od–do. Uložit vytváří pouze nové obory a ukončuje otevřená odebraná přiřazení po potvrzení. Starší končí včera, dnešní dnes (práva trvají do konce dne). Duplicitní výběry nevedou k duplicitním řádkům. Budoucí přiřazení nelze antidatovat; již stanovené konce nelze znovu změnit. Dlaždice učitele a „Moje třídy a obory“ zobrazují všechny obory. Třídní formulář zůstává opakovaně použitelný pro více tříd.

## Testy
| Test | Výsledek |
|---|---|
| Diff, duplicity, historie, dnešní/včerejší konec, budoucí a konečná přiřazení, oprávnění | 29/29 unit testů prošlo |
| DB indexy | Ověřeno živě: vedoucí unikátní škola+obor+učitel pouze otevřené; třídní unikátní třída pouze otevřené |
| Více oborů a více učitelů stejného oboru | Prošlo v transakci s ROLLBACK |
| Dvě spravované třídy, třetí obor zakázaný, ztráta přístupu po odebrání | Prošlo přes my_practice_access pod authenticated |
| Pracoviště a víceoborové sdílení | Prošlo: tři viditelná před odebráním, dvě po odebrání |
| Třídní dvě třídy / druhý otevřený třídní stejné třídy | Prošlo / správně odmítnuto DB |
| Browser 1280/390 | Přihlášený školní panel; lokálně zachycené zápisy: dva obory, zrušení/ potvrzení odebrání, historie, focus v potvrzení, Escape, štítky, bez přetečení a runtime chyb |
| Lint dotčených souborů | Bez chyb |
| Automatické sestavení | OK |
| Data po testu | Modul 1, obory 0, přiřazení 1, firmy/pracoviště 0; skutečné řádky nedotčené |

## Omezení a rizika
- Browser zápisy jsou simulované, nikoli trvalé; SQL testy ověřují skutečná DB pravidla jen v transakci s ROLLBACK.
- Přehled učitele/dlaždice ověřen kódem a sestavením, nikoli browserem pod reálným víceoborovým učitelem.
- Formulář třídního ověřen kódem a databází, nikoli browser přidáním dvou tříd.
- Více kroků Uložit není atomických bez nového RPC; při síťové chybě může být část uložena, hláška žádá obnovit přehled. Unikátní indexy chrání duplicity, ukončení je scoped školou/učitelem a otevřeností.
- Celý projektový test suite nebyl znovu spuštěn; předchozí audit a jeho předexistující selhání zůstávají v původním reportu. Výchozí jsdom běh blokuje chybějící canvas.node; čisté testy spuštěny v dočasném Node prostředí.
- Úplná měřená přístupnost není ověřena.

## Soubory
- src/components/school/PracticeLeadTeacher.tsx
- src/components/school/PracticePeopleManager.tsx
- src/lib/practice-lead-diff.ts a .test.ts
- src/components/dashboard/PracticeDiaryTile.tsx
- src/pages/TeacherPracticeDiary.tsx
- src/test/practice-multi-lead-transaction.sql (pouze test, není migrace)
- src/test/practice-multi-lead-browser.py
- roadmap.md a tento report

Bez nasazení, migrace, RLS/GRANT změn, AGENTS.md, e-mailů, auth účtů a trvalých testovacích dat. Samostatný commit: viz historie commitu „Více oborů Vedoucího OV se zaškrtáváním a zachovanou historií“.
