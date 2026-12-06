# R4 – návrh migrace vracení týdnů

- Nová historie `practice_week_returns`: povinný důvod, zdroj škola/pracoviště, autor, čas a čas opětovného odeslání. Žádné mazání.
- Portálová potvrzení dostanou pouze čas zneplatnění; původní známka/text zůstanou. Současně může být jedno platné potvrzení, po vrácení a novém odeslání vznikne nové.
- Interní chráněný přechod povolí jen submitted/confirmed → draft přes školní RPC nebo ověřenou portálovou akci. Škola: vedoucí OV oboru/vedení/admin, bez demo. Portál: pouze vlastní aktivní pracoviště/týden.
- Vrácení zruší aktivní školní kontrolu, staré hodnocení se přestane počítat jako platné a zůstane označené v historii. Školní a portálový audit obsahuje důvod a zdroj.
- Opětovné odeslání žákem uzavře otevřený záznam vrácení. Odvozená docházka se bere jen z submitted/confirmed, takže po vrácení automaticky zmizí bez zápisu do ruční docházky.
- Fronta ukáže vrácené rozepsané týdny, ale nedovolí je označit jako zkontrolované. Třídní práva se nerozšiřují.
