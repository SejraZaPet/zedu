# Etapa Ž2 – návrh odebrání vlastní přílohy žákem

## Zjištěný stav (6. 12. 2026)

- `practice-diary-files` přijímá JSON pouze pro `action: "preview"`; jinak zpracovává multipart nahrání. Akce delete neexistuje.
- `practice_diary_attachments` má pro authenticated pouze SELECT (`practice_attachments_read`) a RESTRICTIVE demo politiku. DELETE politika ani delete RPC neexistuje.
- `storage.objects` má pro bucket `practice-diary-files` RESTRICTIVE zákazy pro anon i authenticated; přímé smazání klientem tedy není dostupné.
- UI mazání nebylo doplněno a backend, RLS ani storage se nezměnily.

## Minimální návrh ke schválení

1. **Nová JSON akce edge funkce** `practice-diary-files`: `{ action: "delete", attachmentId: uuid }`, striktní validace jako u preview.
2. **Kontext a vlastnictví:** po ověření JWT načíst přílohu a její denní zápis; `entry.student_id` se musí rovnat `auth.uid()` a `attachment.entry_id` cílovému zápisu. Žák musí mít aktivní praxi a škola aktivní modul, stejně jako při registraci nahrání.
3. **Stav týdne:** povolit pouze stav odpovídající stávající `diaryEditable` / `practice_diary_edit_week` (nyní `draft`). Odeslaný, potvrzený ani jinak zamčený týden nelze měnit.
4. **Atomická databázová operace:** nová omezená RPC `practice_attachment_delete(p_attachment, p_actor)` zamkne týden (`FOR UPDATE`), znovu ověří vlastnictví, aktivní praxi/modul, demo zákaz a stav, smaže pouze cílový řádek a vrátí jeho `object_key`. Žádné nové přímé DELETE právo pro klienta.
5. **Soukromý objekt:** edge funkce po úspěšné RPC odstraní pouze vrácený `object_key` z `practice-diary-files` pomocí service role. Chyba storage vrátí srozumitelnou chybu; audit musí umožnit dodatečné odstranění osiřelého objektu.
6. **Audit:** service-only záznam s `actor_id`, `attachment_id`, `week_id`, událostí (`delete_registered`, `storage_deleted` / `storage_failed`), `object_key` a časem; bez obsahu souboru, JWT ani jména žáka. Při použití nové audit tabulky REVOKE PUBLIC/anon/authenticated a zápis pouze přes definer RPC/service roli.
7. **UI po aktivaci:** u každé miniatury v editovatelném dni tlačítko „Odebrat“ (min. 44×44 px), potvrzovací dialog, busy stav, srozumitelná chyba a po úspěchu opětovné načtení příloh a počtu pro limit 3.

## Název pracoviště

Žák čte vlastní `practice_placements`, ale `practice_workplaces` SELECT povoluje jen `practice_employer_leadership` nebo oborové správce. Stávajícím oprávněním tedy název pracoviště žák nezíská; UI zůstává „Pracoviště přiřazené“ a nová RPC se nenavrhla.
