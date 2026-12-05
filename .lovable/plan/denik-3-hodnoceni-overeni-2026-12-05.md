# Bod 3 – školní hodnocení a zbývající omezení

## Hotovo a znovu ověřeno
Existující fronta školních týdnů má filtry třída/obor/stav. Vedoucí OV a vedení dle practice_can_manage_class, školní admin dle is_school_leadership. Povinná známka 1–5 a slovní hodnocení, autor zapsaný za pracoviště; oprava s povinnou poznámkou a append-only historií. Žák vlastní hodnocení čte, třídní bez souběžného oprávnění ne. Připomínky >7 dnů jsou interní přímo ve frontě a žákovské stránce, nikoli v existujícím zvonku.

38 cílených testů prošlo; ROLLBACK ověřil zápis/opravu/neaktuální revizi, žákovské čtení, zákaz třídnímu a anon. Browser 1280/390 se simulovanými zápisy až do viditelného hodnocení a historie prošel, bez přetečení a pageerror. Automatické sestavení OK. Žádná změna SQL bodu 3, skutečných dat, e-mail ani deploy.

## Blokovaná část – vrácení týdne
Aktuální practice_diary_week_validate dovoluje studentovi pouze draft → submitted; školní aktualizaci odmítá. practice_diary_entry_validate dovoluje úpravy pouze v draft. CHECK dovoluje draft/submitted/confirmed, ne returned. Vrácení submitted na draft s historií a opětovné odeslání tedy vyžaduje změnu existující validační funkce týdne a bezpečný nový autorizační mechanismus.

Nové zadání dovoluje SQL jen pro NOVÉ tabulky/funkce/edge/bucket a u existujících tabulek výslovně požaduje zastavit část. Proto nyní neobcházím starý trigger servisním zápisem, nevypínám jej a neměním existující week/entry pravidla. Starší schválení 0117 z jiné části historie není v aktuální DB aplikované (0117 tohoto běhu je pojistka oborů); nespoléhat na něj jako hotový stav.

K rozhodnutí Tyny: výslovně povolit změnu pouze existujících deníkových week/entry validačních funkcí a případných jejich deníkových politik pro vrácení, s append-only historií a ROLLBACK ověřením. UI vrácení nezapnuté, neoznačeno za dokončené.

## Neověřeno a rizika
Úplná matice vedení/školní admin/demo/jiná škola a expirace při opravě; vrácení a znovuodeslání; propojení hlavního zvonku bez starých notifications; skutečný browser zápis (zakázaná trvalá testovací data). Učitel se souběžnými právy třídní+vedoucí smí vidět hodnocení z vedoucího oprávnění. Přihlášení zaměstnavatele blokuje bod 2 a nenásazené funkce; školní hodnocení nenahrazuje samostatné potvrzení zaměstnavatele.
