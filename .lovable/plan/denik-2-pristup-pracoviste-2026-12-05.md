# Bod 2 – zaměstnavatelský přístup: příprava a blokery

## Závazná rozhodnutí nového zadání
Jeden sdílený přístup na pracoviště, bez auth.users. Jméno osoby povinné u každého potvrzení, přístup do odvolání školou; nepoužitá pozvánka 14 dnů, e-mailový kód 10 minut, záložní PIN zámek po 5 pokusech. Pracoviště potvrzuje a hodnotí samo, text + závazná známka, opravy s poznámkou/historií. Předání pouze Vedoucí OV/vedení e-mailem po náhledu a potvrzení nebo A4 listem s QR bez jmen žáků. Páteční připomínky pouze s čekajícím týdnem a s odhlášením. Školní upozornění interní.

## Dostupnost návrhu a e-mailů
Projekt Bezli.cz ani soubor areas/denik-praxe-zamestnavatele-pristup.md není dostupný přes workspace cross-project nástroje: seznam obsahoval čtyři jiné projekty, cílené hledání Bezli.cz bez výsledku. Není tvrzeno, že projekt neexistuje; jen není dostupný této relaci. Před implementací celé smluvní/přístupové varianty dodat tento soubor nebo zpřístupnit přesné projektové ID.

Resend list_connections: žádné dostupné připojení. Vytvoření připojení: https://lovable.dev/connectors/resend/connect?workspace=RRO66mg4PaPKiHmQ9IFi
Ověřená odesílací doména pro Resend nebyla ověřena, protože není dostupný konektor. Nepoužít starý send-email ani vyčítat klíče jako náhradu. Nic nebylo propojeno, odesláno ani nasazeno. Chybějící transport nevydá použitelný e-mailový challenge. Samotné připojení nestačí; před odesíláním ověřit doménu a pravidla odhlášení.

## Co je připravené
`supabase/functions/_shared/practice-workplace-access.ts`: kryptograficky náhodné tokeny, HMAC-SHA256 scope+secret (server-only pepper), konstantní porovnání digestu, kódy/PIN bez modulo bias, vstupy e-mail/jméno/souhlasy, hranice 14 dnů/10 min/5 pokusů, zrušená relace okamžitě nepoužitelná. Rozhraní e-mailového transportu s idempotency key; testovací transport zachytí pouze do paměti. Žádný veřejný endpoint, tabulkové anon právo ani auth účet.

30 minut neaktivity je explicitní pracovní výchozí návrh, ne rozhodnutí z původního souboru. Hodnota před provozem ověřit s návrhem Tyny. Hash pro kódy musí používat zvláštní serverový pepper; neposílat jej do klientu. Bez nové persistence neexistuje skutečný rate limit, atomické spotřebování ani vlastní relace. Tyto helpery se nepoužívají jako hotové přihlášení.

## Zbývající práce za rozhraním
Nové service-only objekty pro přístup/pozvánku, challenge, relace, pokusy/rate limit a audit; GRANT pouze service_role (školní čtení přes autorizované nové RPC), žádná anon práva. Tokeny, kódy, PIN a relace jen jako hash. Hranice podle pracoviště z relace, nikdy school/student/workplace ID klienta jako oprávnění. Zrušení musí být ověřené při každém volání, ne jen při přihlášení; rotace e-mailu zruší staré relace/challenges. Páteční job až po ověření transportu a samostatném povolení nasazení; žádné skutečné testovací e-maily.

Veřejná edge funkce: striktní Zod vstupy, limity těla, CORS, uniformní neúspěch bez existence adresy/pracoviště, žádné tokeny/e-maily/jména do logů/URL. První přijetí pozvánky atomicky se souhlasem (verze podmínek a zpracování), OTP/PIN, audit jména; relace pouze secret v chráněném klientském kontextu. Token listu ve fragmentu, okamžitě odstranit z historie; no-referrer/no-store, žádná analytika této stránky. Token listu není trvalá relace.

Mobilní portal a školní správa přístupu nejsou implementované. Detail týdne přístupný pouze konkrétnímu pracovišti přes historické placement; žádné ostatní žáky stejného oboru. Samostatný audit hodnocení zaměstnavatele musí zaznamenat pracoviště/osobu/čas; existující školní hodnocení nelze obcházet servisním zápisem, protože jeho trigger správně vyžaduje školního autora.

## Ověřeno / neověřeno
8 Deno testů: expirace, replay-stav, PIN 5, revokace, scope hash, souhlasy, dry-run, páteční opt-out. Automatické sestavení OK. Nic se neposlalo, žádná DB změna bodu 2, žádné trvalé záznamy.
Neověřeno: skutečná persistence a paralelní replay/rate limit, relace A/B, úplná UI cesta 390/1280, odesílací doména, právní texty, nasazení. Návrh F2b z předchozího A–E je nahrazen novými rozhodnutími; neaktivovat jeho jednorázovou variantu na jeden týden.
