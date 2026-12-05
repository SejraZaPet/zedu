# C – Přehledy a PDF bez fotografií

## Hotová povolená část
Učitelský deník obsahuje přehled podle školy, třídy, období a žáka, součty hodin a počty dnů. Čte pouze existující autorizovanou docházku a roster. Vedoucí/vedení navíc vidí počet odeslaných týdnů bez hodnocení a počet zápisů mimo aktuální turnus. Třídní čte pouze docházku, nikdy hodnocení/známku/popisy/přílohy.

Export za žáka, třídu i dostupné třídy školy: docházkové PDF bez fotografií, pro třídního bez známek i textů hodnocení; správci navíc vlastní autorizované popisy a poslední hodnocení pracoviště. Nejvýše 1 000 zápisů, postupně po 100 do samostatných PDF, průběh v aplikaci, mezi dávkami předání řízení UI. Bez serverových exportních úloh a bez změn starých tabulek. U školy je rozsah vždy jen autorizované třídy, nikoli automaticky všechny třídy v databázi. Náhled první dávky v izolovaném sandbox iframe; escapované údaje.

## Ověřeno
78 cílených testů, lint dotčených souborů a automatické sestavení OK. Přihlášený browser se simulovanými daty 1280/390: součet 8 h, tiskový náhled, bez fotografií, skutečné stažení čitelného souboru PDF (1 strana, 51 148 bytů), bez přetečení/pageerror. DB přílohy/testovací data nevznikly. Zápisy do databáze nebyly použity. Testy limitů 100/1 000 a 366 dnů jsou v projektu.

## Neúplné a rizika
- Doplněný export správce obsahuje poslední hodnocení a popisy; konkrétní naplněná větev v browser PDF není zvlášť ověřena, oddělení třídního a poslední revize pokrývají nové unit testy.
- Odchylka znamená zápis mimo aktuální uložený turnus; nelze vyčíslit schodek plánovaných hodin, protože předvolby neobsahují plánovaný OD–DO/počet hodin. Vyžaduje schválení změny existujícího deníkového modelu.
- Zaniklé předvolby a ruční školní volna nejsou historickým snapshotem plánu; aktuální srovnání je orientační a viditelně označené.
- Přehled nevyhodnocuje kontrolu plánu u třídního; vrací pouze docházku.
- Rasterizace PDF není zcela bez krátkých CPU špiček. Velké dávky a zátěž na fyzickém telefonu neověřeny; více souborů může prohlížeč požádat povolit.
- Úplný školní export i historie po zániku práva rosteru závisí na dostupnosti existujících RPC; žádná stará práva se nerozšiřují.
- Úplná nová role/školní matice a ostré UI čtení naplněných deníků neověřeny; žádná skutečná data se nevytváří.

Žádné nové SQL nebylo potřeba. Rollback UI: odebrat nové vložení PracticeReports, ponechat všechna skutečná data.

Doplnění: exportní dávky mají kromě 100 řádků hranici 100 000 znaků textu, maximálně 1000 řádků celkem. Období týdnů bere i pondělí před prvním dnem vybraného období. Žákovský štítek Hodnoceno a upozornění po 7 dnech nyní vychází z autorizovaných skutečných hodnocení; jejich nová UI větev nebyla zvlášť browserově ověřena.
