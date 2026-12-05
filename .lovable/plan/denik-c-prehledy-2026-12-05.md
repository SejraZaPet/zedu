# C – Přehledy a PDF bez fotografií

## Hotová povolená část
Učitelský deník obsahuje přehled podle školy, třídy, období a žáka, součty hodin a počty dnů. Čte pouze existující autorizovanou docházku a roster. Vedoucí/vedení navíc vidí počet odeslaných týdnů bez hodnocení a počet zápisů mimo aktuální turnus. Třídní čte pouze docházku, nikdy hodnocení/známku/popisy/přílohy.

Export za žáka, třídu i dostupné třídy školy: docházkové PDF bez fotografií, bez známek i textů hodnocení. Nejvýše 1 000 zápisů, postupně po 100 do samostatných PDF, průběh v aplikaci, mezi dávkami předání řízení UI. Bez serverových exportních úloh a bez změn starých tabulek. U školy je rozsah vždy jen autorizované třídy, nikoli automaticky všechny třídy v databázi. Náhled první dávky v izolovaném sandbox iframe; escapované údaje.

## Ověřeno
76 cílených testů, lint dotčených souborů a automatické sestavení OK. Přihlášený browser se simulovanými daty 1280/390: součet 8 h, tiskový náhled, bez fotografií, skutečné stažení čitelného souboru PDF (1 strana, 51 148 bytů), bez přetečení/pageerror. DB přílohy/testovací data nevznikly. Zápisy do databáze nebyly použity. Testy limitů 100/1 000 a 366 dnů jsou v projektu.

## Neúplné a rizika
- Plnohodnotný export deníku se slovními hodnoceními/známkami pro oprávněné správce není v této první docházkové verzi; třídní je nesmí dostat.
- Odchylka znamená zápis mimo aktuální uložený turnus; nelze vyčíslit schodek plánovaných hodin, protože předvolby neobsahují plánovaný OD–DO/počet hodin. Vyžaduje schválení změny existujícího deníkového modelu.
- Zaniklé předvolby a ruční školní volna nejsou historickým snapshotem plánu; aktuální srovnání je orientační a viditelně označené.
- Přehled nevyhodnocuje kontrolu plánu u třídního; vrací pouze docházku.
- Rasterizace PDF není zcela bez krátkých CPU špiček. Velké dávky a zátěž na fyzickém telefonu neověřeny; více souborů může prohlížeč požádat povolit.
- Úplný školní export i historie po zániku práva rosteru závisí na dostupnosti existujících RPC; žádná stará práva se nerozšiřují.
- Úplná nová role/školní matice a ostré UI čtení naplněných deníků neověřeny; žádná skutečná data se nevytváří.

Žádné nové SQL nebylo potřeba. Rollback UI: odebrat nové vložení PracticeReports, ponechat všechna skutečná data.
