# Přístup pracoviště PINem – krok 1

## Rozsah
- Veřejná stránka `/praxe/pozvanka`, token pouze ve fragmentu URL, PIN, seznam vlastních žáků, týdny a potvrzení s povinnou známkou, slovním hodnocením a jménem osoby.
- Nové service-only objekty pro přístup, relace, pokusy a audit; existující objekty se nemění. Potvrzení se ukládá do nové evidence, nikoli zápisem do existujících týdnů/hodnocení.
- Školní generování A4 listu s QR/PINem a zrušení; e-maily zůstávají vypnuté.
- Pozvánka 14 dnů do prvního použití, přístup do zrušení, pět chybných PINů → zámek 10 minut, nečinnost relace 30 minut.

## Bez nasazení
Zdroj veřejné funkce bude uložen mimo automaticky nasazovanou složku. Produkční funkce ani publikovaná stránka se nemění. Nové SQL bude uloženo jako text před testy; protože migrační nástroj aplikuje změny trvale, rollback-only ověření proběhne v izolované testovací databázi, pokud je dostupná. Neprovádí se žádná trvalá migrace v aplikaci.

## Bezpečnost
PIN, pozvánka a relace: HMAC se serverovým tajemstvím; relace je podepsaná, ověřovaná též proti uloženému hash a odvolání. Každý požadavek kontroluje pracoviště, aktivní modul, členství a platné přiřazení. Odpověď při neplatném/vypršelém/zrušeném/zamčeném přístupu je stejná. Žádné účty, skutečné e-maily, osobní údaje či tokeny v logu.

## Ověření
Unit/Deno testy pravidel a endpointu, SQL transakce s ROLLBACK v izolované databázi, browser 1280/390 se zachycenými požadavky a simulovanými daty. Ostrý průchod není bez nasazení možný a nebude tak označen.

## Rollback
V testovací databázi `ROLLBACK` vrátí všechny objekty i fixture řádky. V aplikaci nevznikají žádné nové objekty ani testovací data, takže není nutný produkční rollback. Zdrojové změny lze vypnout odstraněním nové route a nového ovládání pracoviště; existující evidence se nemění.