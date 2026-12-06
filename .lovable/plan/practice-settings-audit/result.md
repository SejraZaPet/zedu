# Diagnostika nastavení praxe – 6. 12. 2026

## Příčina: co lze a nelze doložit

**Nebylo zjištěno, který požadavek způsobil prázdná období či individuální nastavení. Nelze poctivě určit původce ani tvrdit, že existující řádky byly smazány mými testy. Stejně tak dostupná historie nestačí k absolutnímu vyloučení každého dřívějšího zásahu.**

Čtení skutečné DB při této kontrole:

| Tabulka | Skutečný počet | Statistiky ins / upd / del |
| --- | ---: | --- |
| class_practice_periods | 0 | 43 / 0 / 18 |
| student_practice_overrides | 0 | 6 / 0 / 8 |
| practice_rotation_exceptions | 0 | 8 / 0 / 0 |
| practice_rotation_presets | 4 | 22 / 2 / 0 |

Čísla byla stejná na začátku i konci této kontroly. `pg_stat` jsou kumulativní statistiky fyzických operací, nikoli historie potvrzených změn; ovlivňují je i neúspěšné a vrácené transakce. Neobsahují hodnoty, identitu záznamu, autora ani čas konkrétního mazání. `ins 8, del 0, live 0` u výjimek je slučitelné s vrácenými vloženími, nikoli důkaz osmi uložených a následně ztracených výjimek. Rozdíl mezi uživatelem hlášenými 42 a nynějšími 43 vloženími období nelze bez časově úplných záznamů přiřadit; v tomto běhu nebylo žádné vložení do DB provedeno.

## Co se přesně stalo s předvolbami Č3.A

- `494120f3-8b04-4733-b31b-65ff93e4b5b5`: vytvořena **5. 12. 2026 20:46:05.215090 UTC**, rozsah **5. 12. 2026–31. 5. 2027**, liché týdny, pondělí–pátek; ukončena **6. 12. 2026 07:34:39.118850 UTC**. Původní konec 31. 5. 2027 zůstal zachovaný.
- `bccd704c-914d-41be-a656-e2329c1f6c64`: vytvořena **6. 12. 2026 07:35:12.981558 UTC**, rozsah **30. 11. 2026–6. 12. 2026**, liché týdny, pondělí–pátek, `ended_at NULL`.
- Obě mají stejnou `created_by`, ale **created_by neurčuje autora pozdějšího ukončení**.
- Nejde o doložené zkrácení jednoho řádku na 6. 12.: starý řádek je ukončený se zachovaným koncem v květnu a nový má krátký rozsah. Současný validátor u předvolby změnu `valid_to` vůbec nepovoluje; dovoluje pouze ukončení.
- `PracticeRotationsManager` má výslovné samostatné akce **Ukončit předvolbu** a **Uložit předvolbu**. Formulář nového turnusu inicializuje konec na dnešek, začátek na dnešek a po novém otevření neplní pole z uloženého záznamu. Je to možné vysvětlení krátkého nového rozsahu a zdánlivě resetovaného formuláře, **nikoli důkaz, že Tyna použila právě tuto cestu**.
- Sudá předvolba Č2.A a lichá Č1.A stále existují. Uložené liché/sudé týdny tedy nejsou globálně smazané.

## Audit kódu a migrací

Závazné pravidlo: **přesun, ukončení a změna období žáka na pracovišti smí měnit jen jeho přiřazení na pracovišti, nikoli třídní období, turnusy nebo individuální nastavení.**

| Místo | Provedená kontrola | Výsledek |
| --- | --- | --- |
| Zaměstnavatelé: řádek i detail pracoviště (`PracticeEmployersManager` → `WorkplaceStudents`) | přečtené volající a obsluhy přidání, přesunu, změny období, ukončení | používají pouze přiřazovací RPC; žádné zápisy do čtyř sledovaných tabulek |
| `practice_end_workplace_student` | skutečná definice DB + 0133 | UPDATE pouze `practice_placements`, zkrácení/ended_at |
| `practice_move_students` | skutečná definice DB + 0133 | UPDATE a INSERT pouze `practice_placements`; načítání období je čtení |
| Nové přiřazení s explicitními třídami, starší kompatibilní přiřazení | 0125, 0127, 0128, 0131 | INSERT pouze placementů, překryv bezpečně odmítá; neukončuje turnusy |
| Validátory placementů, období, výjimek a oborových vazeb | všechny skutečné spouštěče a jejich funkce | kontrolují NEW/OLD, obory a členství; žádná DML změna jiných nastavení |
| Období praxe ve Správě školy a učitelském deníku | `PracticePeopleManager`, `TeacherPracticeDiary`, společné `PracticePeriods` a `savePracticePeriod` | vlastní INSERT období, kontrola odpovědi i následného čtení; samostatné Uložit konec aktualizuje jen vybrané období |
| Dny praxe a turnusy v obou obrazovkách | `PracticeRotationsManager` | předvolba/výjimka se mění pouze jejich vlastní výslovnou akcí; starší Ukončit přiřazení aktualizuje jen placement |
| Žákovský deník | načítání placementů a zápis týdnů/položek | neukládá ani nemaže sledovaná nastavení |
| Školní náhled | `school-preview-scope`, `SchoolPreviewBoundary` | filtruje odpovědi podle školy; INSERT období následovaný select používá skutečnou školu; žádné mazání |
| 0124–0134 | vyhledání a čtení dotčených definic | žádný DELETE/TRUNCATE sledovaných tabulek ani UPDATE předvoleb; 0133 změnila validátor, 0134 opravila překlep, nikoli data |
| Retenční úloha `run_log_retention` | skutečná definice DB | jen webové chaty a e-mailové logy |
| Automatický úklid dema | skutečný `demo_purge_pair`, `demo-cleanup`, dostupný `demo_cleanup_log` | dynamicky může mazat řádky dema podle vlastnických UUID, pak smazat demo uživatele; nesouvisí s akcí přesunu |

Dynamický úklid dema je reálná potenciální mazací cesta, kterou nelze přehlédnout při hledání jen přímého `DELETE FROM <tabulka>`. Chrání jej ověření demo páru a zákaz sdílených/nedemo účtů. Autorka zachovaných předvoleb není demo a není v `demo_pairs`. Dostupný log 6. 12. **03:00:09.996963 UTC** uvádí odstranění jednoho demo páru, jedné demo třídy a jeho her/členství; neuvádí odstranění sledovaných nastavení. Není to důkaz úplného soupisu všech následných kaskád, ale neposkytuje podklad pro připsání ztráty Č3.A této úloze.

Další potenciální cesty:
- `class_practice_periods`: kaskádové smazání při smazání třídy nebo školy.
- `student_practice_overrides`: kaskáda při smazání třídy, školy nebo profilu žáka.
- Předvolby a turnusové výjimky nemají tyto kaskády; jejich FK rodičovské mazání blokují.
- Starší politika umožňuje správci praxe přímý DELETE období a přepsání (`cpp_delete`, `spo_delete`); authenticated má příslušné právo. Současné formuláře tuto akci nenabízejí. U předvoleb/výjimek authenticated DELETE nemá.
- Kontrola oborů naopak brání odebrání posledního oboru navázané třídy; nemaže její období ani výjimky.

**Nebyla nalezena vadná vazba přesunu na třídní/individuální nastavení. Proto se v tomto diagnostickém úkolu neměnil aplikační kód, DB ani oprávnění.**

## Audit dřívějších testů a úklidu

Zdroj: `/mnt/chat-history/pages/0013.md`, skutečné tool argumenty/výsledky, nikoli jen závěrečná tvrzení. Řada starších argumentů je již v historii zkrácena.

- Před aktivací: 42319 má viditelné BEGIN/ROLLBACK; opakované pokusy 42385–42456, 42711–42737, 43092–43096, 43233–43426 jsou delší zkrácené záznamy. Zapisují dočasné fixture; nelze rekonstruovat všechny jejich konce jen z popisu „rollback“.
- 0124–0126: aktivace 44000/44005/44035. Testy 44027/44029/44036/44038 začínají BEGIN, některé selhaly; dlouhé konce nejsou zachované. Žádné viditelné mazání těchto čtyř tabulek.
- 0127–0130: migrace 44151, 44613/44617/44639; testy 44623–44641 měly chyby, jejich opravy jsou v historii přiznané. Překryv předvoleb se opravoval použitím již existujících předvoleb, ne jejich smazáním. Pozdější dc527677 uložený návrh není automaticky důkaz provedení SQL.
- b7ac6d1c: 45309 je pouze nulový INSERT `WHERE false` v BEGIN/ROLLBACK, ne celý test uvedený v popisu. 45310 dočasně vkládá období a má explicitní ROLLBACK. 45312 je delší zkrácená transakce; 45315 poté čte nulu období a zachovaný původní placement. Starší souhrny tedy místy popisují širší ověření, než dokládá jednotlivý viditelný požadavek.
- eb6fe649: 45484–45518 jsou **neúspěšné testovací pokusy přes migrační nástroj**, některé záměrně končí výjimkou `ROLLBACK_TEST_OK`. Jejich viditelné SQL nezačíná explicitním transakčním BEGIN; BEGIN uvnitř DO je PL/pgSQL blok, ne transakce. Dostupný instalovaný Drizzle migrátor (`pg-core/dialect.js:60`, `node-postgres/session.js:180–192`, `drizzle-kit/bin.cjs:78900–78905`) vykonává migrační SQL v jedné transakci a při chybě dává ROLLBACK. To podporuje návrat těchto neúspěšných pokusů; kompletní tehdejší tool wrapper ani všechny zkrácené argumenty však nemáme. **Nebyl nalezen úspěšně provedený úklid mimo transakci na sledovaných tabulkách. Nelze to změnit na bezvýhradnou záruku všech historických příkazů.**
- 062c344c: 45711 a 45766 mají úplně viditelné BEGIN → vložení období → ROLLBACK; poslední požadavek potom čte `remaining_periods:0`. Vrácení dočasného INSERTu není DELETE původních řádků. 45737 má delší zkrácený test práv, návrat nuly období a stále aktivního placementu.
- Soubory testů pro víceoborové třídy obsahují DELETE dočasných `class_practice_fields` uvnitř BEGIN/ROLLBACK, nikoli DELETE období či přepsání. Browser test oborů má simulované DELETE odpovědi; editace souboru s SQL není sama provedení SQL.
- Návrhy rollbacku s DROP TABLE a návrhy INSERT/UPDATE ve složce plánů jsou **texty**, ne doklady spuštění. Ze samotného commitu nelze vyvozovat provedení SQL.

## Logy a možnost obnovy

V dostupném výsledku dotazu na logy byla nejstarší relevantní HTTP data přibližně **6. 12. 08:34:56 UTC**. Požadavky z 07:34–07:35 ani historický neúspěšný POST Přidat období nebyly vráceny. V prohledaném dostupném okně nebyl nalezen POST/PATCH/DELETE na čtyři sledované tabulky. To **není důkaz**, že dříve neproběhl. Databázové logy obsahují obecné údaje o trvání, nikoli původní hodnoty období. Auditní tabulka nevrátila odpovídající události a sledované tabulky nemají auditní spouštěče zapisující staré hodnoty.

- `pg_stat` nelze použít k obnově hodnot. Mrtvé tuple nejsou zpřístupněná bezpečná záloha; žádné pokusy o jejich čtení/obnovu se neprováděly.
- Částečně zůstává historie **předvoleb**: lze přečíst liché týdny, dny a původní konec květen. Není to historie `class_practice_periods` ani individuálních výjimek a nelze ji zaměnit za jejich hodnoty.
- Lovable Cloud nabízí denní databázové snímky, nikoli PITR na libovolný čas. Inventář záloh nelze tímto nástrojem přečíst. Otevřete **More → Database → Manage → Backups** a zjistěte nejbližší dřívější dostupný UTC čas. Existence vhodného snímku zatím není ověřená.
- Před případnou obnovou exportovat současný stav: **More → Database → Manage → Settings → Export data**, Database → Export → Start export. Export obsahuje databázi i účty s hashi hesel; nikoli storage soubory, kód funkcí, secrets ani konfiguraci poskytovatelů přihlášení.
- Bezpečná izolovaná diagnostika: **již existující export z doby před ztrátou**, pokud jej máte, obnovit mimo produkci do samostatného projektu, vyčíst jen dotčené záznamy a porovnat je; dnešní export sám historické smazané řádky nevrátí. V Cloud nelze denní snímek obnovit do jiného Cloud projektu. Nedoporučuji obnovu produkce naslepo jen kvůli těmto tabulkám.
- Obnova přes Backups vrací **celou databázi stejného projektu**, včetně schématu, je trvalá, ztratí změny po snímku a na několik minut databázi znepřístupní. Storage soubory nejsou v denních zálohách ani exportu; stahují se zvlášť z **More → Storage**. Částečná obnova tabulek není nabízená akce Backups.
- Teprve po získání prokazatelných hodnot připravit konkrétní INSERTy **jen chybějících ID**, s kontrolou školy/třídy/členství a srovnáním před/po; pro již existující uzavřenou předvolbu nepoužít přímé od-ukončení. Nic z tohoto postupu nebylo spuštěno.

## Přidat období: nynější ověření

Skutečný přihlášený browser jako administrátorka v náhledu školy, **1280×1800 a 390×844**. Formulář Č3.A vyplněn:
- od **30. 11. 2026**, do **31. 5. 2027**, poznámka **Praxe Č3.A**;
- skutečný klik vyvolal jeden INSERT požadavek se správnou Č3.A, školou, daty a poznámkou;
- požadavek byl **zablokován před odesláním**, aby nedošlo ke změně dat;
- UI ukázalo: „Uložení období se nepodařilo potvrdit. Obnovte přehled a zkontrolujte období, než jej přidáte znovu.“ Nikdy neukázalo úspěch;
- nula pageerror, žádné vodorovné přetečení; automatické aktualizace profiles byly zablokované také.

Snímky chybového stavu `/tmp/browser/practice-settings-audit/1280-failed-save.png` a `390-failed-save.png` byly zkontrolovány. Nejde o prokázané úspěšné uložení: podle zákazu zápisů jsem ho neprovedl. Dřívější rollback prokázal povolení období s koncem v srpnu; nové květnové hodnoty byly ověřeny jako obsah požadavku a jednotkovým testem, nikoli novým zápisem v DB. Přesnou příčinu Tynina historického neúspěchu z těchto podkladů zjistit nelze.

## Změněno / ověřeno / neověřeno

- **Změněno:** pouze diagnostické hlášení, textový návrh SQL, roadmap a regresní testy. Závazné oddělení nastavení zaznamenáno do projektové paměti. Žádné změny chování, dat, DB/RLS, AGENTS.md, nasazení či publikace.
- **Ověřeno:** 58/58 cílených testů, ESLint bez chyb, diff check bez chyb, automatické sestavení OK; skutečné čtení DB, výše uvedené zdrojové cesty a bezpečný browser obou šířek. Nových 12 kontrol hlídá zápisy v posledních definicích funkcí, jeden test přesné květnové období. Tyto kontroly definic nejsou vydávány za nový transakční test RPC.
- **Neověřeno:** konkrétní autor/příkaz dřívější ztráty, úplné konce zkrácených historických tool požadavků, existence vhodné zálohy, původní hodnoty individuálních výjimek, skutečné úspěšné uložení květnového období. Obnova čeká na hodnoty z důvěryhodného podkladu a výslovné schválení konkrétních zápisů.
- **Kredity:** začátek 65,85; poslední ověřený zůstatek 54,04, rozdíl 11,81 kreditů; nad bezpečnostní hranicí 8.