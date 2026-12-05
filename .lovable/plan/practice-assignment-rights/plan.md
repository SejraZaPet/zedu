# Oprava oprávnění přiřazování – 5. 12. 2026

Třídní nepřiřazuje ani obor, ani pracoviště. Vedoucí OV přiřazuje jen do vlastního oboru a nepřeřazuje žáka jiného efektivního oboru. Vedení/admin školy spravují vlastní školu. Globální systémový admin ponechává dosavadní podporu.

## Dotčené objekty
- `practice_assign_student_fields`: odebrání třídního; zákaz přeřazení OV zahrnuje také efektivní jednooborový fallback.
- `practice_workplace_student_access`: odebrání třídního ze sdílené autorizace přiřazování.
- `practice_assign_students_to_workplace`: výslovná kontrola správce pracoviště před zpracováním dávky; kontrola efektivního oboru každého žáka zůstává.
- `spf_read` i `practice_field_row_visible` už povolují čtení třídnímu své třídy. Nemění se.
- Nemění se `practice_placements`, její RLS/trigger, týdny, hodnocení, kontakty ani obsah dat.

Původní úplné definice: `original.sql`; nové: `changes.sql`; návrat: `rollback.sql`. Návrat není spuštěn a obnovil by i zrušené právo třídního – jen pro vědomou obnovu při regresi.

## Ověření
Transakční test na skutečné DB s novou označenou třídou, dvěma obory a dvěma pracovišti; všechny vložené řádky v ROLLBACK. Matice: třídní odmítnut oběma RPC, čtení svého oboru zachováno; OV vlastní obor OK/cizí odmítnut; vedení/admin školy OK; cizí škola, demo a anon odmítnuty. Jednotkové testy rozhodování a regrese deníku; browser 1280/390 bez skutečných zápisů; automatické sestavení.

## Fronta
Bod D je zrušen. A, B, C a E zůstávají v původním pořadí za dokončením aktivace portálu; tato oprava má přednost a na klíč portálu nečeká. Bez publikace a změny AGENTS.md.
