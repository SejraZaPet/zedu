# Stav spolupráce – návrh, nic neaplikováno
`archived_at` v `practice_companies` / `practice_workplaces` stačí pro aktuální stav Spolupracujeme/Nespolupracujeme a datum ukončení. Neuchovává důvod ani historii obnovení. UI proto používá archivaci/obnovení, nic nemaže.

Minimální rozšíření ke schválení: nullable `cooperation_reason text` (limit 1000 znaků validačním triggerem) u firmy i pracoviště. Po obnovení důvod i datum mizí; pro trvalou historii by byl vhodný nový samostatný historický objekt, ne zneužití dohod.

```sql
-- NÁVRH, NESPOUŠTĚT bez schválení změny existujících tabulek
ALTER TABLE public.practice_companies ADD COLUMN cooperation_reason text;
ALTER TABLE public.practice_workplaces ADD COLUMN cooperation_reason text;
```

Trvalé mazání: stávající UI jej nenabízí. Bez serverové atomické kontroly všech přiřazení a historických kontaktů/dohod/portálu nelze bezpečně povolit mazání pouze podle klientského počtu. Doplnění bezpečné jednotlivé mazací funkce a chování navázané firmy čeká na rozhodnutí společně s návrhem stavů. Záznamy s historií nelze mazat; při této práci se žádná existující data nemažou.
