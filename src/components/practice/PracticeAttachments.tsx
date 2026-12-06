import { useCallback, useEffect, useRef, useState } from 'react';
import { Paperclip, Eye, Loader2, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Tables } from '@/integrations/supabase/types';
import { deletePracticeAttachment, practiceAttachmentsAvailable, uploadPracticeAttachments, PRACTICE_PHOTO_LIMIT } from '@/lib/practice-attachments';

type Attachment = Tables<'practice_diary_attachments'>;

export default function PracticeAttachments({ entryId, editable = false, available = practiceAttachmentsAvailable, thumbnails = false, deletable = false, onCountChange }: { entryId: string; editable?: boolean; deletable?: boolean; available?: boolean; thumbnails?: boolean; onCountChange?: (count: number | null) => void }) {
  const [rows, setRows] = useState<Attachment[]>([]);
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ url: string; mime: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Attachment | null>(null);
  const input = useRef<HTMLInputElement>(null); const epoch = useRef(0);
  const load = useCallback(async () => {
    if (!available) return;
    onCountChange?.(null);
    const ticket = ++epoch.current;
    const result = await supabase.from('practice_diary_attachments').select('*').eq('entry_id', entryId).order('created_at');
    if (ticket !== epoch.current) return;
    if (result.error) { setError('Přílohy se nepodařilo načíst.'); return; }
    const nextRows = result.data ?? []; setRows(nextRows); setThumbnailUrls({}); onCountChange?.(nextRows.length);
    if (thumbnails) {
      const images = nextRows.filter(row => row.mime_type.startsWith('image/'));
      const urls = await Promise.all(images.map(async row => {
        const previewResult = await supabase.functions.invoke('practice-diary-files', { body: { action: 'preview', attachmentId: row.id } });
        return [row.id, previewResult.data?.url ?? ''] as const;
      }));
      if (ticket === epoch.current) setThumbnailUrls(Object.fromEntries(urls.filter(([, url]) => !!url)));
    }
  }, [entryId, available, thumbnails, onCountChange]);
  useEffect(() => { setRows([]); setError(''); void load(); const ticket = epoch.current; return () => { epoch.current = ticket + 1; }; }, [load]);
  const upload = async (files: File[]) => {
    if (!available || !editable || !files.length) return;
    setBusy(true); setError('');
    try { await uploadPracticeAttachments(entryId, files, { available, existingCount: rows.length }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Nahrání selhalo.'); }
    finally { await load(); setBusy(false); }
  };
  const show = async (row: Attachment) => {
    setBusy(true); setError('');
    const result = await supabase.functions.invoke('practice-diary-files', { body: { action: 'preview', attachmentId: row.id } });
    if (result.error || !result.data?.url) setError('Příloha není dostupná.');
    else setPreview({ url: result.data.url, mime: row.mime_type });
    setBusy(false);
  };
  const remove = async (row: Attachment) => {
    setBusy(true); setError('');
    try { await deletePracticeAttachment(row.id); }
    catch (e) { setError(e instanceof Error ? e.message : 'Fotku nelze odebrat.'); }
    finally { setConfirmDelete(null); await load(); setBusy(false); }
  };
  if (!available) return null;
  return <section aria-label="Přílohy dne" className="space-y-2">
    {editable && <><input ref={input} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; void upload(files); }} /><Button variant="outline" size="sm" disabled={busy || rows.length >= PRACTICE_PHOTO_LIMIT} onClick={() => input.current?.click()}><Paperclip className="mr-2 h-4 w-4" />Přiložit fotky</Button></>}
    {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Zpracovávám přílohy…</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">{rows.map((row, index) => {
      const image = row.mime_type.startsWith('image/'); const thumbnail = thumbnailUrls[row.id];
      return <div key={row.id} className="flex flex-col items-start gap-1"><Button variant="outline" size="sm" className={thumbnails && image ? 'practice-attachment-thumb' : ''} aria-label={`Zobrazit přílohu ${index + 1}`} disabled={busy} onClick={() => void show(row)}>
        {thumbnails && image && thumbnail ? <img src={thumbnail} alt={`Fotografie dne ${index + 1}`} referrerPolicy="no-referrer" /> : <Eye className={thumbnails ? '' : 'mr-2 h-4 w-4'} />}
        {(!thumbnails || !image) && <>Příloha {index + 1} · {row.mime_type === 'application/pdf' ? 'PDF' : 'foto'}</>}
      </Button>{(editable || deletable) && <Button variant="ghost" size="sm" className="min-h-11 text-destructive" disabled={busy} aria-label={`Odebrat fotku ${index + 1}`} onClick={() => setConfirmDelete(row)}><Trash2 className="mr-1 h-4 w-4" />Odebrat fotku</Button>}</div>;
    })}</div>
    <AlertDialog open={!!confirmDelete} onOpenChange={value => { if (!value && !busy) setConfirmDelete(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Odebrat fotku?</AlertDialogTitle><AlertDialogDescription>Fotka se trvale smaže z deníku. Tuto akci nelze vrátit.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="min-h-11" disabled={busy}>Zrušit</AlertDialogCancel><AlertDialogAction className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy} onClick={event => { event.preventDefault(); if (confirmDelete) void remove(confirmDelete); }}>Odebrat fotku</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <Dialog open={!!preview} onOpenChange={value => { if (!value) setPreview(null); }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Soukromá příloha</DialogTitle><DialogDescription>Náhled přílohy denního zápisu.</DialogDescription></DialogHeader>{preview?.mime === 'application/pdf' ? <iframe title="PDF příloha dne" sandbox="" referrerPolicy="no-referrer" src={preview.url} className="h-[65vh] w-full" /> : preview && <img alt="Fotografie denního zápisu" referrerPolicy="no-referrer" src={preview.url} className="max-h-[65vh] w-full object-contain" />}</DialogContent></Dialog>
  </section>;
}
