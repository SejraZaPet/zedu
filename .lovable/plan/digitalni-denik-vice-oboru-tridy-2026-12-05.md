# Digitální deník – více oborů u třídy (5. 12. 2026)

Schváleno Tynou. Mění se jen nová deníková tabulka `class_practice_fields` a nové deníkové funkce.
Před migrací: 1 skutečný řádek (Č1.A, kuchar_cisnik, vytvořen 5. 12. 2026 18:54 UTC) – migrace jej nemění.

## Nálezy „jeden obor na třídu“
- PK `(class_id)` → nově `(class_id, field_key)`.
- `my_practice_access`: `jsonb_agg(f.class_id)` by vracel duplicity → `DISTINCT`.
- `practice_rotation_validate`: `SELECT ... INTO v_field` bere náhodný jeden obor; placement kontroloval `v_field = ANY(w.field_keys)` → nově průnik oborů třídy a pracoviště.
- `is_practice_lead_for_class`, `practice_class_active`, `practice_student_active`, `practice_class_rows_validate`, `student_practice_overrides_validate`: používají EXISTS → fungují beze změny (vedoucí kteréhokoli oboru třídy).
- RLS politiky `cpf_*`, `demo_guard_class_practice_fields`, GRANTy, CHECK, FK, trigger a indexy: beze změny.

## SQL (migrace 0115)
```sql
ALTER TABLE public.class_practice_fields DROP CONSTRAINT class_practice_fields_pkey;
ALTER TABLE public.class_practice_fields ADD CONSTRAINT class_practice_fields_pkey PRIMARY KEY (class_id, field_key);
-- my_practice_access: DISTINCT class_id
-- practice_rotation_validate: v_field -> v_fields text[]; placement: w.field_keys && v_fields
```
(plné těla funkcí viz `drizzle/migrations/0115_*.sql`)

## Rollback
Lze jen pokud žádná třída nemá více oborů:
```sql
-- SELECT class_id FROM class_practice_fields GROUP BY 1 HAVING count(*)>1;  -- musí být prázdné
ALTER TABLE public.class_practice_fields DROP CONSTRAINT class_practice_fields_pkey;
ALTER TABLE public.class_practice_fields ADD CONSTRAINT class_practice_fields_pkey PRIMARY KEY (class_id);
-- obnovit těla my_practice_access a practice_rotation_validate z migrací 0103/0108/0113
```
