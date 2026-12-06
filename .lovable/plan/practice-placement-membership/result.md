# Správná třída placementu a viditelnost deníku – 6. 12. 2026

## Příčina

- Dialog předával pouze ID žáků, nikoli zvolenou třídu. Funkce při více vyhovujících třídách použila stabilní první třídu; UI navíc žáky nejprve deduplikovalo a teprve potom filtrování tříd, takže zvolená neprvní třída mohla žáka skrýt.
- Původní funkce už členství při výběru třídy vyžadovala. Bez historie členství nebo auditovaného INSERTu nelze zpětně prokázat, jak přesně vznikl řádek `794a47e3-c4e2-4791-b666-43552ff7608c` s Č2.A. Pokud žák nikdy členem Č2.A nebyl, dostupná data původ INSERTu nevysvětlí. Rizikové bylo i nepředání výběru a absence závěrečné kontroly členství po uzamčení třídy.
- „Mizení“ způsobilo čtení `practice_workplace_student_data`: placement se načetl jen tehdy, když existoval odpovídající řádek žák+stejná třída v aktuálních kandidátech. Nekonzistentní placement tedy zmizel z „Aktuálně zde“.
- Žákovská dlaždice používá `my_practice_diary_classes` → `practice_student_active`. Modul Žatce je aktivní (`enabled=true`, platnost 5. 12. 2026–30. 6. 2030), Č3.A má obory a žák je jejím členem, ale všechny třídy Žatce měly 0 období praxe. Bez období je dlaždice správně skrytá. Podmínka nebyla obejita.

## Změněno

- Migrace `0131_practice_placement_membership_and_visibility.sql` přidala `practice_assign_students_to_workplace_classes`: UI předává seznam žáků a stejně dlouhý seznam jejich zvolených tříd. Před INSERTem funkce zamkne třídu a znovu ověří školu, členství, efektivní obor, oprávnění a dostupnost žáka/pracoviště. Nikdy nepřijme třídu, kde žák není členem.
- Stávající pětargumentová `practice_assign_students_to_workplace` zůstala jako kompatibilní wrapper nad stejnou zpřísněnou kontrolou.
- `practice_workplace_student_data` vrací všechny placementy dostupných pracovišť bez podmínky aktuální shody třídy a doplňuje jméno žáka a název placementové třídy. Kandidáti i zápis vylučují technické preview účty.
- Migrace `0132_practice_workplace_data_demo_guard_fix.sql` opravila v nové čtecí funkci název stávající demo kontroly na `is_demo_user`; žádná data se nezměnila.
- UI filtruje třídu před deduplikací, předává zvolené třídy a zobrazuje nekonzistentní aktuální i historické placementy s textem „Žák není členem třídy.“ Nic nemaže.
- Správa třídy při chybějícím období vysvětluje „Žáci uvidí deník až po nastavení oboru a období praxe.“ Tlačítko „Nastavit období praxe“ přesune fokus na formulář období.
- Testy: rozšířené `workplace-students.test.ts`, reálný `practice-placement-membership-transaction.sql`, prohlížeč `practice-assignment-rights-browser.py`.

## Skutečný DB rollback

Test použil běžného žáka `fdcd46a5-08f2-450e-a004-d051013f1d6c`, Č3.A `ea31ecae-be78-457d-9376-62a5723b4b75`, Č2.A `40abff8f-8572-429b-96a4-cc9c1d94f9d6` a Školní jídelnu `9ac4a301-443f-4f5e-a386-7b60b82bd4c6`.

Prošlo:

1. Pokus o nové přiřazení s explicitní Č2.A byl odmítnut textem „Žák není členem vybrané třídy“.
2. Přiřazení s Č3.A na 1.–30. 9. 2027 uložilo `class_id=Č3.A`.
3. Původní nekonzistentní placement `794a47e3…` zůstal v datech pracoviště se jménem Testovací a třídou Č2.A; nový placement se zobrazil s Č3.A.
4. Po dočasném období Č3.A vrátilo `my_practice_diary_classes` pod identitou žáka Č3.A, tedy podmínka dlaždice/menu byla splněna.
5. Původní řádek zůstal po celou dobu beze změny. Po ROLLBACK nezávislé čtení potvrdilo: počet období Č3.A = 0, dočasné placementy = 0, původní placement stále Č2.A / 2026-12-06 / 2027-08-31 / ended_at NULL.

## Další ověření

- 15/15 cílených unit testů; lint a typová kontrola prošly; build OK.
- Prohlížeč 1280/390 px se simulovanými zápisy: RPC obsahuje `p_classes=[vybraná třída]`, nekonzistentní žák zůstal vidět s varováním, tlačítko období nastavilo fokus formuláři. Chyby stránky 0; skutečné zápisy z prohlížeče 0.
- Žádné Tyniny datové řádky nebyly změněny. Bez publikace, deploye a úpravy AGENTS.md.

## Návrh datové opravy – NESPUŠTĚNO, ke schválení

```sql
UPDATE public.practice_placements
SET class_id = 'ea31ecae-be78-457d-9376-62a5723b4b75'
WHERE id = '794a47e3-c4e2-4791-b666-43552ff7608c'
  AND student_id = 'fdcd46a5-08f2-450e-a004-d051013f1d6c'
  AND class_id = '40abff8f-8572-429b-96a4-cc9c1d94f9d6';
```

## Neověřeno

- Reálná dlaždice v přihlášeném účtu konkrétního žáka na bezli.cz nebyla otevřena; ověřena byla stejná serverová podmínka pod jeho identitou v rollbacku a samostatný test dlaždice.
- Původní INSERT nekonzistentního řádku není v dostupné telemetrii, proto jeho historická příčina zůstává neprokázaná. Nové cesty mají explicitní výběr a závěrečnou kontrolu.

Poslední měření kreditů: zůstatek **1,83**.
