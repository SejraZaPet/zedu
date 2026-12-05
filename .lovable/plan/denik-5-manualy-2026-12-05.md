# Digitální deník – osnovy a stručné drafty manuálů

Drafty k obsahovému schválení, bez nasazení. Popisují ověřený stav tohoto běhu; přílohy a přístup zaměstnavatele nejsou aktivované, vrácení týdne není hotové. PDF export neobsahuje fotografie. Nepoužívat skutečná jména žáků v ukázkách.

## Bezli admin
**Osnova:** modul → časovač → oprávnění → podpora.
**Draft:** Ve správě školy otevřete Moduly a nastavte Digitální deník, začátek a konec platnosti v pražském čase. Ověřte stav Aktivní/Naplánováno/Vypršelo a správnou školu. Vypnutí nemaže historii; demo deník nevidí. Skutečný obsah neupravujte kvůli testům. Nenasazené přílohy ani přístup pracoviště nezapínejte bez bezpečnostního ověření.

## Admin školy
**Osnova:** obory třídy → třídní/vedoucí → období → pracoviště → kontrola nastavení.
**Draft:** V Obory a třídní vyberte třídu a zaškrtněte všechny její obory. U Vedoucího OV vyberte všechny obory učitele. Jeden učitel může vést více oborů a být třídním více tříd; jedna třída má nejvýše jedno otevřené přiřazení třídního. Odebrání oboru potvrďte; při navázaných datech je odmítnuto a důvod zobrazen. Nastavte období, individuální výjimky a turnusy. V Zaměstnavatelích vytvořte firmu, pracoviště, obory, historii kontaktu a dohodu; CSV nejprve zkontrolujte v náhledu. Připravené staré pozvánky nejsou funkční zaměstnavatelské přihlášení.

## Vedoucí OV / vedení
**Osnova:** třídy/obory → turnus/placement → kontrola týdne → hodnocení → historie → PDF.
**Draft:** Otevřete Deník a kontrola. Vedoucí OV spravuje třídy svých oborů, vedení všechny dostupné třídy školy. Třídu s více obory spravuje vedoucí kteréhokoli z nich. Vyberte dny, sudé/liché ISO týdny nebo blok a přiřaďte aktivní pracoviště se společným oborem. V Kontrole deníků filtrujte třídu/obor/stav, přečtěte týden a zapište za pracoviště povinnou známku a slovní hodnocení. Oprava vyžaduje důvod, původní hodnocení zůstane v historii. Nepotvrzené týdny starší sedmi dnů se označí uvnitř aplikace. Vrácení týdne zatím není možné; zamčení neobcházejte. PDF připravte podle období/třídy/žáka, bez fotografií.

## Třídní učitel
**Osnova:** docházka → součet → export → ochrana hodnocení.
**Draft:** Vyberte svou třídu a období. Uvidíte dny, OD–DO a hodiny, nikoli slovní hodnocení, známky ani přílohy. Docházku lze připravit do PDF. Pokud současně vedete příslušný obor, další obsah získáte z vedoucího oprávnění, ne z role třídního. Nejasné přiřazení řešte se školním adminem.

## Běžný učitel
**Osnova:** dostupnost deníku → potřebné přiřazení.
**Draft:** Deník není automaticky dostupný každému učiteli. Zobrazení se řídí školním přiřazením třídního či Vedoucího OV a obdobím praxe. Pokud jej potřebujete pro svou práci, požádejte školního admina o správné přiřazení. Nezískáváte tím přístup k jiné škole nebo cizím oborům.

## Žák
**Osnova:** aktivní praxe → den → OD–DO → kontrola → odeslání → hodnocení.
**Draft:** Otevři Digitální deník, vyber třídu a den. Vyplň OD–DO a popis práce; hodiny se dopočítají. Časy se nesmí překrývat a den musí patřit do tvé praxe a přiřazení pracoviště. U nezletilého přes osm hodin uvidíš upozornění, ne automatický zákaz. Zkontroluj zápisy a odešli neprázdný týden; potom je zamčený. Své hodnocení uvidíš u týdne. Přílohy zatím nejsou aktivované a vrácení k opravě se připravuje. Pozvánku pracovišti nikdy neposíláš ty.

## Zaměstnavatel – jednostránkový návrh s QR
**Osnova A4:** pracoviště → první přístup → týdny → potvrzení/hodnocení → oprava → kontakt školy.
**Draft pro budoucí aktivaci:** Přístupový list nebo pozvánku předává Vedoucí OV/vedení školy. Jeden přístup je sdílený pro pracoviště. Při prvním vstupu uveďte e-mail, jméno odpovědné osoby a potvrďte podmínky a informace o zpracování údajů. E-mailový kód platí deset minut; bez e-mailu je plánován záložní PIN z listu se zámkem po pěti chybných pokusech. U každého potvrzení uveďte své jméno, zkontrolujte dny, časy a popis, vyplňte povinný text i známku. Známka je závazná, oprava bude vyžadovat důvod a historii. Přístup platí do zrušení školou; nepoužitá pozvánka čtrnáct dnů. Páteční připomínky čekajících týdnů bude možné vypnout. Tato přihlášení zatím nejsou aktivovaná.

**QR v draftu:** existující `docs/practice-manuals/qr-bezli.svg` odkazuje pouze na veřejný web Bezli, není přístupovým tokenem. Skutečný Přístupový list s osobním capability tokenem lze vytvořit až po dokončení bodu 2; nesmí obsahovat jména žáků ani PII v URL. Nepředávat současný veřejný QR jako funkční přihlášení zaměstnavatele.

## Kontrola před finálním vydáním
Doplnit anonymizované snímky, právní texty a role; nepopsat blokované funkce jako dostupné. Před zaměstnavatelským návodem dokončit bezpečnou relaci, odvolání, e-maily a skutečné testy. Před fotografiemi povolit a ověřit nasazení příloh. Texty byly vytvořeny bez testovacích dat, e-mailů a nasazení; plná obsahová revize Tynou zbývá.
