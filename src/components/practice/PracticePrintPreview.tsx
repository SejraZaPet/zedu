import { useRef } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function PracticePrintPreview({ html, onClose }: { html: string; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  return <Dialog open={!!html} onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-w-6xl"><DialogHeader><DialogTitle>Tiskový náhled</DialogTitle></DialogHeader><Button variant="outline" onClick={() => { const win = frame.current?.contentWindow; if (win) { win.focus(); win.print(); } }}><Printer className="mr-2 h-4 w-4" />Tisk</Button><iframe ref={frame} title="Tiskový náhled praxe" sandbox="allow-same-origin allow-modals" srcDoc={html} className="h-[65vh] w-full border border-border" /></DialogContent></Dialog>;
}