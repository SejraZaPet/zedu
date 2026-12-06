import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export const PRACTICE_HELP = {
  period: "Období určuje, od kdy do kdy má třída praxi. Žákovi se Deník praxe ukáže jen v tomto období. Bez uloženého období se deník nezpřístupní; platí také stávající zařazení žáka do praxe.",
  from: "První den, kdy mají zařazení žáci třídy dostupný Deník praxe.",
  to: "Poslední den dostupnosti deníku. Prázdný konec znamená období bez stanoveného konce.",
  note: "Vaše označení období, například Praxe Č3.A. Poznámka nemění termíny ani docházku.",
  rotations: "Určují konkrétní dny a týdny docházky uvnitř období praxe: například Po–Pá, liché či sudé týdny nebo pevný blok. Slouží pro docházku a kontrolu chybějících záznamů; nemění, kdo deník vidí.",
  who: "Celá třída, nebo konkrétní žák. Individuální turnus platí jen pro vybraného žáka a v jeho rozsahu má přednost před třídním.",
  rotationFrom: "První den platnosti tohoto turnusu. Dostupnost deníku se nadále řídí obdobím praxe třídy.",
  rotationTo: "Poslední den tohoto turnusu, nikoli konec období praxe třídy. Pro celoroční turnus zadejte konec plánované praxe, ne dnešní datum.",
  days: "Vyberte dny, kdy žáci docházejí na praxi, například pondělí až pátek. Platí pouze ve zvolených týdnech a uvnitř období praxe.",
  block: "Souvislý rozsah od–do bez střídání týdnů; zahrnuje i soboty a neděle. České svátky se vyřazují. Pro praxi jen Po–Pá použijte výběr dnů.",
  parity: "Liché nebo sudé číslo kalendářního týdne podle ISO, ne střídání od začátku turnusu. Například týden 49 je lichý, týden 50 sudý.",
  exception: "Jednorázová změna docházky, ne dostupnosti deníku. Zvolte žáka v Pro koho a stejný den od–do, například Bez praxe 10. 12. kvůli návštěvě lékaře; vyplňte důvod. Celá třída použije výjimku pro všechny.",
  override: "Zařadí nebo vyloučí konkrétního žáka z praxe v daném období, například vyloučení žáka během dlouhodobého uvolnění. Není to změna dnů turnusu. Samostatný formulář tohoto nastavení zde zatím není dostupný.",
} as const;

export default function PracticeHelp({ label, children }: { label: string; children: React.ReactNode }) {
  return <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label={`Vysvětlení: ${label}`}><Info className="h-4 w-4" aria-hidden="true" /></Button></PopoverTrigger><PopoverContent align="start" className="max-w-[calc(100vw-2rem)] text-sm leading-relaxed" aria-label={label}>{children}</PopoverContent></Popover>;
}