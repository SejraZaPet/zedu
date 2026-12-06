# Etapa H – návrh migrace 0140

- `practice_week_reviews` a `practice_portal_confirmations`: nový `not_graded boolean NOT NULL DEFAULT false`.
- `grade` je nullable; původní rozsah 1–5 zůstává. Nový CHECK vyžaduje právě jednu variantu: číselná známka bez N, nebo `grade IS NULL` s N.
- `evaluation` má výchozí prázdný text a horní limit 10 000 znaků; povinnost alespoň jednoho znaku se odstraňuje. Existující řádky se neupravují.
- Portálová RPC pouze přijme/předá `not_graded` a vrátí jej v potvrzení. Ostatní autorizace, stavy týdnů, hodiny a audit zůstávají.
- Trigger školních oprav se nemění: oprava má důvod, předchůdce musí být aktuální, UPDATE/DELETE jsou zakázané.
- Rollback je v `rollback.sql`; před návratem odmítne pokračovat, pokud by existovaly nové N/prázdné záznamy, které by staré schéma nemohlo bez ztráty obsahovat.
