import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@4';
import { sanitizePracticeAttachment } from '../_shared/practice-attachment-sanitize.ts';

const Id = z.string().uuid();
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
export async function readPracticeFileBody(req: Request, limit: number): Promise<Uint8Array> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const part = await reader.read(); if (part.done) break;
    length += part.value.length;
    if (length > limit) { await reader.cancel(); throw new Error('Body too large'); }
    chunks.push(part.value);
  }
  const payload = new Uint8Array(length); let offset = 0;
  for (const part of chunks) { payload.set(part, offset); offset += part.length; }
  return payload;
}

/** No direct Storage access. Only a caller's authorized entry is accepted. */
export async function handlePracticeFiles(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return response({ error: 'Nepovolený požadavek.' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return response({ error: 'Služba příloh není dostupná.' }, 503);
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return response({ error: 'Přihlaste se znovu.' }, 401);
  const client = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const auth = await client.auth.getUser(authorization.slice(7)).catch(() => null);
  if (!auth || auth.error || !auth.data.user) return response({ error: 'Přihlaste se znovu.' }, 401);
  const admin = createClient(url, service, { auth: { persistSession: false } });
  try {
    const contentType = req.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const text = new TextDecoder().decode(await readPracticeFileBody(req, 4096));
      const body = z.object({ action: z.enum(['preview', 'delete']), attachmentId: Id }).strict().safeParse(JSON.parse(text));
      if (!body.success) return response({ error: 'Neplatný požadavek.' }, 400);
      if (body.data.action === 'delete') {
        // Owner-only, draft-only check, audit row and DB delete happen atomically in the RPC.
        const removed = await admin.rpc('practice_attachment_delete', { p_attachment: body.data.attachmentId, p_actor: auth.data.user.id });
        if (removed.error || typeof removed.data !== 'string') return response({ error: 'Fotku nelze odebrat. Týden může být odeslaný nebo zamčený.' }, 403);
        await admin.storage.from('practice-diary-files').remove([removed.data]);
        return response({ deleted: true });
      }
      // RLS deliberately denies class-teacher-only access.
      const row = await client.from('practice_diary_attachments').select('object_key').eq('id', body.data.attachmentId).maybeSingle();
      if (row.error || !row.data) return response({ error: 'Příloha není dostupná.' }, 403);
      const signed = await admin.storage.from('practice-diary-files').createSignedUrl(row.data.object_key, 60);
      if (signed.error) return response({ error: 'Náhled se nepodařilo připravit.' }, 503);
      return response({ url: signed.data.signedUrl, expiresIn: 60 });
    }
    // Bound the body even if Content-Length is absent or forged.
    const payload = await readPracticeFileBody(req, 10 * 1024 * 1024 + 65536);
    const form = await new Response(new Uint8Array(payload).buffer, { headers: { 'Content-Type': contentType } }).formData();
    const entryId = Id.safeParse(form.get('entryId')); const file = form.get('file');
    if (!entryId.success || !(file instanceof File)) return response({ error: 'Neplatný soubor nebo zápis.' }, 400);
    const entry = await client.from('practice_diary_entries').select('id,week_id,student_id').eq('id', entryId.data).eq('student_id', auth.data.user.id).maybeSingle();
    if (entry.error || !entry.data) return response({ error: 'Zápis není dostupný.' }, 403);
    const week = await client.from('practice_diary_weeks').select('status').eq('id', entry.data.week_id).maybeSingle();
    if (week.error || week.data?.status !== 'draft') return response({ error: 'Týden je zamčený.' }, 409);
    const count = await client.from('practice_diary_attachments').select('id', { head: true, count: 'exact' }).eq('entry_id', entryId.data);
    if (count.error) return response({ error: 'Přílohy se nepodařilo ověřit.' }, 503);
    const clean = await sanitizePracticeAttachment(new Uint8Array(await file.arrayBuffer()), file.type, count.count ?? 0);
    const objectKey = `${entryId.data}/${crypto.randomUUID()}`;
    const uploaded = await admin.storage.from('practice-diary-files').upload(objectKey, clean.bytes, { contentType: clean.mime, upsert: false });
    if (uploaded.error) return response({ error: 'Soubor se nepodařilo uložit.' }, 503);
    const registered = await admin.rpc('practice_attachment_register', { p_entry: entryId.data, p_actor: auth.data.user.id, p_key: objectKey, p_mime: clean.mime, p_size: clean.bytes.length });
    if (registered.error) {
      // Only this request's newly created object; never prior files.
      await admin.storage.from('practice-diary-files').remove([objectKey]);
      return response({ error: 'Týden se změnil nebo již má tři fotky. Obnovte přehled.' }, 409);
    }
    return response({ id: registered.data });
  } catch {
    // Never log JWTs, file contents, student names or signed URLs.
    return response({ error: 'Soubor není platný nebo jej nelze bezpečně zpracovat.' }, 400);
  }
}
if (import.meta.main) Deno.serve(handlePracticeFiles);