# Vysvětlivky nastavení praxe – 6. 12. 2026

## Příčina / zjištění
Nastavení období, turnusů a jednotlivých výjimek mají odlišný význam; doplněna vysvětlení místo změny pravidel. Individuální turnusy a docházkové výjimky jsou dostupné pro jednotlivé žáky. Samostatný formulář pro `student_practice_overrides` (zařazení/vyloučení žáka z období) v současné aplikaci neexistuje: tabulka je pouze ve filtrech a kontrolách vazeb, nikoli v zapisovacím formuláři.

## Změněno
- Úvodní věta pod hlavním nadpisem Období praxe.
- Klikací ikony informace u období, jeho dat a poznámky, turnusů, Pro koho, Turnus od/do, pevného bloku, dnů, lichých/sudých týdnů, výjimek a individuálního zařazení. Krátké české texty s příklady, otevření klávesnicí či dotykem, zavření Escape a návrat zaměření.
- Období vysvětluje dostupnost deníku; turnusy docházku, nikoli přístupová práva. Text respektuje existující individuální zařazení, obory a modul, neslibuje přístup každému žákovi pouze na základě období.
- Pevný blok výslovně zahrnuje víkendy; české svátky jsou vyřazeny. Liché/sudé týdny používají ISO číslo týdne, ne střídání od začátku turnusu.
- Překrývající se předvolby jsou rozpoznány také před odesláním; serverový validátor zůstává autoritativní a beze změny. Hláška vysvětluje konflikt a odkaz „Ukončit původní“ přesune zaměření na existující akci u přesného původního záznamu. Samotný odkaz nic neukončuje, nevkládá ani nemaže. Při více překryvech nabídne každý; pokud se původní záznam mezitím změnil, nabídne obnovu seznamu.
- Přidán bezpečný stav při následné změně dat na neplatný rozsah; nevzniká chyba celé stránky. Upravena čitelnost delšího odkazu na telefonu.
- V dotčeném zobrazení jména odstraněno dvojí hledání a nepodmíněné předpokládání nalezeného žáka; jména a pořadí beze změny.

## Kde nastavit konkrétní žáky Č3.A
Správa školy → Digitální deník → Období praxe → Vybrat třídu Č3.A → Dny praxe a turnusy → Pro koho → vybrat konkrétního žáka.
- Individuální turnus: zvolit od–do, dny a týdny či blok → Uložit předvolbu. Platí pouze pro tohoto žáka; v platném rozsahu má přednost před třídním turnusem.
- Denní výjimka: ponechat konkrétního žáka v Pro koho, vyplnit stejné datum od–do a důvod, v části Výjimky zvolit Bez praxe / Zařadit den do praxe → Přidat výjimku.
- Pro více vybraných žáků se tato existující akce provádí jednotlivě; výběr není hromadný.
- Zařazení/vyloučení z celého období zde nelze uložit. Minimální navazující řešení: samostatná část se stejným autorizovaným seznamem žáků třídy, volbou Zařadit/Vyloučit, daty od–do, důvodem a potvrzeným načtením uloženého řádku přes existující oprávnění; historie bez mazání. Není implementováno, nevznikají nová práva ani změny DB/RLS. Existující tabulka nemusí znamenat, že aktuální práva dovolují každé takové uložení; to by bylo nutné před implementací samostatně ověřit.

## Ověřeno
- Skutečná přihlášená administrátorka v náhledu Admin školy; reálná data, nikoli simulované odpovědi.
- Prohlížeč 1280×1800 a 390×844: 13 vysvětlivek otevřeno, na počítači Enter, na telefonu dotyk; Escape vrací zaměření. Obsah se vejde do obrazovky.
- Č3.A nabídla 21 konkrétních žáků; vybrán Žák Testovací. Vyplněna denní výjimka 10. 12. 2026 s důvodem Návštěva lékaře, tlačítko Přidat výjimku dostupné; otevřen místní náhled individuální předvolby. Nic neuloženo.
- Skutečná uložená třídní předvolba vyvolala vysvětlený překryv; odkaz zaměřil správné tlačítko ukončení. Nevznikl zápisový požadavek. Změna následného data na neplatný rozsah nezpůsobila chybu stránky.
- Žádná chyba stránky ani vodorovné přetečení. Všechny zápisové požadavky jsou blokované před odesláním; zablokovány pouze běžné automatické aktualizace profiles. Žádný skutečný zápis do praxových ani jiných dat.
- 39/39 testů (16 turnusy, 12 izolace přiřazení, 11 uložení období); nové tři případy ověřují společný krajní den, vyloučení jiné třídy/žáka a ukončených předvoleb, nepřekrývající se sousední data.
- ESLint 0 chyb, 1 upozornění na společný export textů a komponenty; kontrola rozdílů bez chyb. Automatické sestavení OK.
- Snímky a kontrolní skript v /tmp/browser/practice-help/; dočasné, bez dodávky v Files.

## Neověřeno
Skutečné uložení individuální předvolby/výjimky, ukončení původní předvolby a úspěšné uložení období nebylo provedeno kvůli zákazu změn dat. Neověřeny samostatné relace OV a třídního; neměnila se oprávnění. Publikovaný bezli.cz se neověřoval ani nepublikoval. Chybějící formulář zařazení/vyloučení pouze popsán a navrženo minimální řešení.

## Kredity
Začátek 53,14; poslední ověřený zůstatek 49,74. Bezpečnostní hranice 8 nedosažena.

Bez deploye/publikace, zásahu do AGENTS.md, DB/RLS a dat.
