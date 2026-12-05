import { useCallback, useEffect, useRef, useState } from 'react';
import { Paperclip, Eye, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Tables } from '@/integrations/supabase/types';

type Attachment = Tables<'practice_diary_attachments'>;
// Rollout stays off until the protected server function has been deployed and verified.
const serverReady = import.meta.env.VITE_PRACTICE_FILES_READY === 'true';
export default function PracticeAttachments({ entryId, editable = false, available = serverReady }: { entryId: string; editable?: boolean; available?: boolean }) {
  const [rows, setRows] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ url: string; mime: string } | null>(null);
  const input = useRef<HTMLInputElement>(null); const epoch = useRef(0);
  const load = useCallback(async () => {
    if (!available) return;
    const ticket = ++epoch.current;
    const result = await supabase.from('practice_diary_attachments').select('*').eq('entry_id', entryId).order('created_at');
    if (ticket !== epoch.current) return;
    if (result.error) setError('Přílohy se nepodařilo načíst.'); else setRows(result.data ?? []);
  }, [entryId, available]);
  useEffect(() => { setRows([]); setError(''); void load(); return () => { epoch.current++; }; }, [load]);
  const upload = async (files: File[]) => {
    if (!available || !editable || !files.length) return;
    setBusy(true); setError('');
    try {
      if (files.length + rows.length > 6) throw new Error('K zápisu lze přiložit nejvýše 6 souborů.');
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error('Vyber JPEG, PNG, WebP nebo PDF do 10 MiB.');
      }
      for (const file of files) {
        const body = new FormData(); body.set('entryId', entryId); body.set('file', file);
        const result = await supabase.functions.invoke('practice-diary-files', { body });
        if (result.error || !result.data?.id) throw new Error('Přílohu nelze uložit. Obnov přehled a ověř, že týden není zamčený.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Nahrání selhalo.'); }
    finally { await load(); setBusy(false); }
  };
  const show = async (row: Attachment) => {
    setBusy(true); setError('');
    const result = await supabase.functions.invoke('practice-diary-files', { body: { action: 'preview', attachmentId: row.id } });
    if (result.error || !result.data?.url) setError('Příloha není dostupná.');
    else setPreview({ url: result.data.url, mime: row.mime_type });
    setBusy(false);
  };
  if (!available) return null;
  return <section aria-label="Přílohy dne" className="space-y-2">
    {editable && <><input ref={input} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; void upload(files); }} /><Button variant="outline" size="sm" disabled={busy || rows.length >= 6} onClick={() => input.current?.click()}><Paperclip className="mr-2 h-4 w-4" />Přiložit soubory</Button></>}
    {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Zpracovávám přílohy…</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">{rows.map((row, index) => <Button key={row.id} variant="outline" size="sm" disabled={busy} onClick={() => void show(row)}><Eye className="mr-2 h-4 w-4" />Příloha {index + 1} · {row.mime_type === 'application/pdf' ? 'PDF' : 'foto'}</Button>)}</div>
    <Dialog open={!!preview} onOpenChange={value => { if (!value) setPreview(null); }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Soukromá příloha</DialogTitle><DialogDescription>Náhled přílohy denního zápisu.</DialogDescription></DialogHeader>{preview?.mime === 'application/pdf' ? <iframe title="PDF příloha dne" sandbox="" referrerPolicy="no-referrer" src={preview.url} className="h-[65vh] w-full" /> : preview && <img alt="Fotografie denního zápisu" referrerPolicy="no-referrer" src={preview.url} className="max-h-[65vh] w-full object-contain" />}</DialogContent></Dialog>
  </section>;
}