# Chybějící akce ve školním náhledu – 6. 12. 2026

## Příčina
Skutečný přihlášený prohlížeč jako Kristýna: v globálním pohledu byly všechny tři akce viditelné, ve view-as Admin školy nikoli. RPC vracela `capabilities: {end: true, move: true}`, ale `filterSchoolPreviewRpc` rekonstruoval odpověď pouze ze students/placements/workplaces. Do WorkplaceStudents dorazily capabilities undefined. `canAssign` bylo true (Přidat žáky viditelné), `archived` false. Nešlo o chybějící funkce, parsování booleanů ani archiv; stará oříznutá cache mohla stav dočasně zachovat.

## Změněno
- Školní filtr zachovává výhradně známé booleany end/move. Neznámá metadata se nekopírují a všechny stávající školní filtry zůstávají.
- Query key má verzi capabilities-v2, takže existující cache bez capabilities nebude po opravě použita.
- Přísnou kontrolu dostupnosti funkcí není nutné obcházet: opravena skutečná ztráta údajů, potvrzené funkce nyní zobrazují akce i ve školním náhledu. Práva přiřazování a archivace se nemění.

## Pravidlo a kontrola dalších míst
**Pravidlo:** Oprávněný správce musí mít u aktuálního žáka dostupné akce pracoviště i ve školním náhledu; ukončené přiřazení patří jen do historie. Školní náhled nesmí odkrýt jinou školu.

| Místo | Kontrola | Výsledek |
|---|---|---|
| Správa školy → Zaměstnavatelé (`SchoolAdmin`) | přečteno + skutečný browser | stejný PracticeEmployersManager; opraveno |
| Seznam pracovišť / Detail a historie (`PracticeEmployersManager`) | přečteno + browser obou pohledů | oba používají WorkplaceStudents, archived z pracoviště/firmy; všechny akce viditelné |
| Učitelský Digitální deník (`TeacherPracticeDiary`) | přečteno | používá tentýž manager; dostupnost podle lead_field_keys/leadership_school_ids; bez samostatné ztráty capabilities |
| Přidat žáky → potvrzení přesunu | přečteno WorkplaceStudents | používá společné canMove, RPC a srozumitelnou chybu; oprava společné odpovědi se vztahuje i sem |
| Přesunout jinam / Změnit období / Ukončit | přečteno + skutečné otevření dialogů | stejné dostupnostní podmínky, existující srozumitelná chyba; žádné zápisy |
| Aktuálně zde / Historie / kandidáti / konflikty | přečteno WorkplaceStudents a workplace-students, testy + browser | overlapsWorkplace vylučuje ended_at, aktuální rozsah dne; ukončené řádky zůstávají v historii |
| Školní náhled (`school-preview-scope`) | přečteno, reprodukce, 18 testů | ztráta capabilities opravena, cizí vnořené seznamy stále filtrovány |
| Čtečka practice_workplace_student_data | přečtena definice 0133 + skutečná síťová odpověď | funkční booleany true/true, aktivní i historická data; beze změny |
| practice_end_workplace_student / practice_move_students | přečteny definice 0133 | autorizace admin/vedení/OV oboru, anon/demo odmítnuti, ukončené řádky nejsou vstupem aktivního přesunu; beze změny |
| Úlohy na pozadí / serverové funkce | prohledány supabase/functions na názvy těchto RPC/capabilities | žádný další spotřebitel těchto akcí nalezen |

## Ověřeno
- Reálná odpověď obsahuje aktuální placement `02c591fb-d441-4a5a-a723-5d6e792e6299`, Č3.A, 2026-12-06 až 2027-08-31, ended_at NULL.
- Starý `794a47e3-c4e2-4791-b666-43552ff7608c` Č2.A má ended_at 2026-12-06T07:21:08.762778+00:00 a ve skutečném UI je pouze v historii.
- Skutečný přihlášený browser 1280×1800 / 390×844: nejprve globální pohled, pak lokální view-as school_admin. Žádné síťové odpovědi nebyly simulovány. V obou šířkách, po přepnutí i novém načtení, viditelné tři akce v seznamu a detailu. Otevřen dialog přesunu, období (od 2026-12-06, do 2027-08-31) a potvrzení ukončení; zrušeno bez uložení.
- 0 zápisových RPC, 0 pageerror, žádné vodorovné přetečení. Snímky ověřeny vizuálně; uložené pouze dočasně v /tmp/browser/workplace-actions.
- 60/60 cílených testů, ESLint dotčených souborů, diff check; automatické sestavení build OK. První běh ve výchozím jsdom narazil na chybějící canvas.node; čistě logické testy opakovány v Node a všechny prošly.

## Neověřeno
- Skutečné uložení přesunu/období/ukončení: zákaz změn dat respektován. Nešlo o simulaci zápisů; žádné uložení se nespouštělo.
- Škola nyní nenabízí jiné aktivní cílové pracoviště stejného oboru, takže přesun nelze dokončit bez vytvoření dat; nic nevytvořeno.
- Samostatné účty vedoucího OV/vedení/školního admina nebyly přihlašovány; jejich podmínky ověřeny čtením a existujícími testy práv. Reálný browser byl globální admin včetně view-as.
- Bezli.cz po publikaci neověřeno; publikace/deploy se neprovádí.

## Kredity a ochrana
Při kontrole zůstatek 81,46; zaznamenaný rozdíl proti začátku 84,16 je 2,70 kreditů. Hodnota před závěrečným uložením.
Bez změn DB/RLS/GRANT, dat Tyny nebo AGENTS.md; bez deploye/publikace.