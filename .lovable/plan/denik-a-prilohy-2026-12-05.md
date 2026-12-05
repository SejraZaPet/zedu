# A – Soukromé přílohy deníku

## Stav a hranice schválení
Přílohy nelze bezpečně zapnout bez nasazení nové serverové upload funkce. Storage seznam povolených MIME kontroluje deklaraci, nikoli skutečný obsah; klientská kontrola sama nestačí. Zákaz deploye zůstává nadřazený. V tomto kroku pouze připravená a testovaná serverová validace, žádný bucket/SQL/UI upload ani souborová data.

## Připravené pravidlo
Navržený provozní limit: 6 souborů na denní zápis, každý nejvýše 10 MiB. JPEG/PNG/WebP/PDF; ověření signatury, ne přípony. Fotografie se musí před uložením skutečně dekódovat a znovu zakódovat bez metadat (orientaci zachovat), na serveru odmítnout příliš mnoho pixelů. Pouhý podpis nestačí. PDF bez spustitelných akcí/skriptů/příloh; doporučená sanitizace a antivirová kontrola. Náhodné UUID názvy, původní název jen bezpečný zobrazovaný text.

## Následné SQL – zatím neaplikováno
Nová practice_diary_attachments: UUID, entry_id, owner_id, random object_key, MIME, velikost, stav pending/ready/failed, created_at. Žádné UPDATE/DELETE pro klienty. Server rezervuje místo v transakci se zámkem týdne a limitem šesti; kontroluje vlastní den, nezamčený týden, aktuálně aktivní modul. Pending upload blokuje odeslání nebo finalizace po odeslání selže; vyžaduje nový schválený mechanismus odeslání, ne úpravu starých týdnů v tomto kroku.

Nový soukromý bucket practice-diary-files (Storage API, ne SQL), 10 MiB, povolené čtyři MIME. Nové bucket-scoped politiky: jen SELECT autorizované ready přílohy; přímý INSERT/UPDATE/DELETE zakázán, upload pouze ověřenou funkcí. Žádná anon oprávnění. Existující storage.objects politiky jsou bucket-scoped; žádnou neměnit. Žák jen vlastní, Vedoucí OV oboru třídy/vedení správy třídy; třídní a rodič nic. Podepsaný odkaz nejvýše 60 sekund, zobrazit v izolovaném náhledu, ne ukládat URL do řádků. Bez přijetí veřejného bucketu jako náhrady.

## Co čeká
Výslovné povolení nasadit upload/náhled funkci; pak zapsat úplný SQL do plánu a aplikovat nové objekty, ověřit JWT/RLS, závod upload–odeslání, EXIF/GPS a skutečný upload/read-back. Úklid pouze neúspěšných nových vlastních objektů, nikdy stávající obsah. Vypnutí: skrýt upload a odebrat nové objekty pouze po ověření, že neobsahují skutečná data; rollback není spuštěn.
