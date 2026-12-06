# Výběr školy ve správě uživatelů — 6. 12. 2026

## Rozsah a příčina

- Detail uživatele načítal pouze volný text `profiles.school`; chybělo načtení a ovládání vazby `profiles.school_id`. Nešlo o odfiltrování demo školy.
- V databázi byly čtením nalezeny všechny tři požadované školy: SOU a SOŠ SČMSD Žatec, Demo škola Bezli a ZŠ Testovací Praha.
- Stávající politika `profiles_update_self_or_admin` dovoluje globálnímu adminovi (`is_admin()`) změnu profilu. `schools` může globální admin číst celé. Žádná politika ani GRANT nebyly změněny.

## Změněno

- Nový sdílený `SchoolCombobox`: Command + CommandInput, hledání bez diakritiky a ohledu na velikost písmen, české řazení, všechny školy včetně demo a volba „Bez školy“.
- `UserSchoolAssignment`: samostatná akce „Změnit/přiřadit školu“ v detailu libovolného uživatele (učitel, žák, rodič i další role). Po výběru následuje potvrzovací okno; zapíše se pouze `school_id` jednoho profilu. Úspěch/česká chyba je oznámena toastem. Prázdná odpověď UPDATE se nehlásí jako úspěch.
- Akce je v detailu i u nepřiřazených učitelů dostupná pouze globálnímu administrátorovi (`realRole === "admin"` přes stávající hook). Školní admin ani ostatní pracovníci akci nedostanou; stávající RLS se neobchází.
- Nepřiřazení učitelé používají stejný výběr školy místo vlastní kopie.
- Nový jednotlivě zakládaný uživatel a případný rodič používají stejný výběr a uloží jak čitelný název, tak `school_id`.
- Hromadný import a hromadné akce nebyly změněny.
- Volný text školy z registrace je v detailu odlišen od skutečně přiřazené školy.

## Ověřeno

- 9/9 cílených testů ve 4 souborech: hledání, demo škola, „Bez školy“, jednotlivý PATCH pouze s `school_id`, odebrání hodnotou `null`, prázdná odpověď oprávnění a zobrazení akce pouze globálnímu adminovi.
- ESLint nových souborů a nepřiřazených učitelů bez chyb; dotčené staré soubory prošly s vypnutými již existujícími pravidly `no-explicit-any`, `exhaustive-deps` a `only-export-components`. Jejich historické `any` nebyly refaktorovány.
- `git diff --check` bez chyb; automatické sestavení a typová kontrola náhledu: `build OK`.
- Přihlášený globální admin, skutečný testovací žák v detailu, 1280 px: všechny 3 školy + „Bez školy“, hledání `zatec`/`demo`, potvrzení a simulované přiřazení Žatec.
- 390 × 844 px: stejná nabídka a hledání, potvrzení a simulované odebrání školy. Detail má šířku přesně 390 px, bez vlastního horizontálního přetečení; potvrzovací okno je použitelné. Žádné `pageerror`.
- Oba zamýšlené PATCH požadavky byly zachyceny v prohlížeči a simulovány. Obsahovaly pouze `school_id` a filtr jednoho zadaného profilu. Vedlejší průběžný zápis aktivity aplikace byl rovněž zachycen a neodeslán.
- Následné čtení skutečné databáze potvrdilo testovacího žáka nadále se `school_id NULL`; 0 ostrých zápisů.

## Neověřeno / známá omezení

- Skutečný zápis do databáze nebyl podle zadání proveden; ověřena je definice stávajících RLS pravidel a simulovaný UI průchod, nikoli ostrý UPDATE.
- Samostatný prohlížečový průchod pod identitou školního admina nebyl proveden; skrytí akce pro non-admin je pokryto komponentovým testem a podmínkou na `realRole`.
- Původní široká tabulka uživatelů na pozadí rozšiřuje stránku nad 390 px. Nový dialog přetečení nepřidává; starší tabulkový layout nebyl v rámci malé změny upravován.
- Fyzické zařízení/Safari a tisk nebyly ověřeny.

## Soubory

- `src/lib/user-school.ts`
- `src/components/admin/SchoolCombobox.tsx`
- `src/components/admin/UserSchoolAssignment.tsx`
- `src/components/admin/UserDetailDialog.tsx`
- `src/components/admin/UsersManager.tsx`
- `src/components/admin/UnassignedTeachersManager.tsx`
- `src/lib/user-school.test.ts`
- `src/components/admin/SchoolCombobox.test.tsx`
- `src/components/admin/UserSchoolAssignment.test.tsx`
- `src/components/admin/UserDetailDialog.school.test.tsx`
- `roadmap.md`

## Kredity a publikace

- Průběžně zaznamenáno za tento požadavek: **7,10 kreditu** (aktuální požadavek zatím není finálně uzavřen).
- Zůstatek pracovního prostoru: **24,10 kreditu**.
- Bez publikace, deploye, změn DB schématu/RLS/dat a bez změny `AGENTS.md`.
