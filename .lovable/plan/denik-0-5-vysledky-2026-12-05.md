# Výsledek nového zadání 0–5

| Bod | Hotovo / ověřeno | Nehotovo / neověřeno | Commit |
|---|---|---|---|
| 0 více oborů | Browser 1280/390 se simulovanými zápisy: dva obory, save/readback, odebrání a vysvětlení blokace. Nové triggery 0117, ROLLBACK bez změn. Celá sada 2183 prošlo / stejných 13 původních selhání. Opraven jeden deníkový test starého názvu dlaždice. | Dvourelacový souběh neověřen. | a0d1512b |
| 1 přílohy | Soukromý bucket/0118 metadata, serverové dekódování/EXIF/GPS/otočení, odmítnutí aktivního PDF, 6 Deno a 27 frontend testů, ROLLBACK limit/lock/žák/OV/třídní/anon. | Funkce nenásazená; UI za vypnutou aktivací. Skutečný upload/náhled a úplná matice neověřeny. | e1f24c7a |
| 2 zaměstnavatel | Připravené náhodné tokeny/HMAC, pravidla 14 dnů/10 min/5 pokusů/odvolání/souhlasy, rozhraní e-mailu a 8 Deno testů s in-memory dry-run. | Vlastní relace, persistence/rate limit, portal, audit a samostatné potvrzení neimplementované. Podrobný soubor Bezli.cz nedostupný; Resend připojení chybí, doména neověřena. | d0cd539d |
| 3 školní hodnocení | Fronta/filtry, povinná známka+text, historie, lokální upozornění; 38 testů, ROLLBACK a browser 1280/390. | Vrácení/znovuodeslání blokuje nutná změna existujícího deníkového week validátoru, mimo současný rozsah pouze nových objektů. Hlavní zvonek nepropojen. | a605a361 |
| 4 přehledy | Součty, orientační odchylky turnusu, PDF bez fotografií do 1000 řádků v dávkách, náhled; 23 testů, browser 1280/390, skutečné stažení. | Schodek plánovaných hodin (chybí plánované hodiny), ruční volna, fyzická mobilní velká zátěž neověřeny. | 7d74dc72 |
| 5 manuály | Osnovy a stručné drafty všech 7 rolí, zaměstnavatel jednostránková osnova s odkazem na veřejný QR; 14 regresních testů. | Finální obsah/snímky schválení, skutečný přístupový list až po bodu 2. | 66e1bd7a |

## Testy a sestavení
Celá sada: 2196 testů, 2183 prošlo / 13 selhalo, 363 souborů prošlo / 5 selhalo. Původní selhání: BezlaiTutorChat 3, academy-view 7, ai-models-single-source 1, presentation-editor-layout 1, MoodCard 1. Nedotčeny. Testovací prostředí mělo chybějící volitelný canvas.node; izolovaný preload mimo projekt vypnul pouze volitelné rozšíření. Jedno další selhání deníku byl test starého názvu odkazu; opravena závislost na textu, skutečné oprávnění a cíl zůstávají ověřené. Automatické sestavení po každém bodu OK, poslední 20:33:01 UTC. Manuální build/typecheck nespouštěn podle pravidel prostředí. Lint příloh 0 chyb/1 varování ref cleanup, ostatní dotčený test bez chyb.

## Data a bezpečnost
Finální skutečné počty stejné: class_practice_fields 1, school_staff_roles 22, diary_weeks/reviews/attachments 0, nový bucket objects 0. Žádné skutečné řádky nebyly upraveny/smazány, auth účet ani e-mail vytvořen/odeslán. Testy SQL dosáhly TEST_OK_ROLLBACK. RLS/GRANT ne-deníkových tabulek beze změny; nové Storage politiky omezují pouze nový bucket, anon nemá tabulková práva. AGENTS.md nedotčen, žádný deploy.

## Potřebné kroky Tyny
- Před aktivací příloh povolit nasazení a skutečné bezpečnostní ověření serverové funkce; do té doby vypnuté.
- Zpřístupnit soubor areas/denik-praxe-zamestnavatele-pristup.md z projektu Bezli.cz (nástroje jej nenalezly mezi dostupnými projekty).
- Dostupné Resend připojení vytvořit zde: https://lovable.dev/connectors/resend/connect?workspace=RRO66mg4PaPKiHmQ9IFi ; pak ověřit doménu. Žádné odesílání do té doby.
- Výslovně rozhodnout, zda povolit změnu existujícího deníkového validátoru týdne pro vrácení; aktuální zadání u existujících objektů požaduje zastavit.
- Rozhodnout plánované hodiny a obsahové schválení manuálů. 30 min neaktivity je pracovní návrh, ne ověřené pravidlo z nedostupného souboru.

## Kredity
Při závěrečné kontrole zbývá 65,41 kreditu. Odhad zbývající práce po odblokování: aktivace/ověření příloh 8–15, úplný zaměstnavatelský přístup a bezpečnostní testy 35–65, vrácení týdne 10–20, doplnění přehledů/manuálů 10–20; celkem orientačně 63–120 kreditů, bez příslibu ceny a externích provozních nákladů.

## Soubory
Jednotlivé reporty denik-0 až denik-5 v .lovable/plan, roadmap.md; migrace 0117/0118 a metadata, nové PracticeAttachments + test, practice-diary-files/index.ts/test, _shared/practice-attachment-sanitize.ts/test, _shared/practice-workplace-access.ts/test, upravené StudentPracticeDiary/PracticeReviewQueue, regresní class-fields browser/transaction a diary-access test. Detailní SQL a rollback před aplikací jsou v reportech bodů 0 a 1.
