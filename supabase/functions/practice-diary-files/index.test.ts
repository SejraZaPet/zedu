import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handlePracticeFiles, readPracticeFileBody } from './index.ts';
Deno.test('CORS preflight and invalid method do not read credentials', async () => {
  const preflight = await handlePracticeFiles(new Request('http://localhost', { method: 'OPTIONS' }));
  assertEquals(preflight.status, 200); assertEquals(preflight.headers.get('access-control-allow-origin'), '*'); await preflight.text();
  const invalid = await handlePracticeFiles(new Request('http://localhost'));
  assertEquals(invalid.status, 405); await invalid.text();
});
Deno.test('request body limit is enforced without Content-Length', async () => {
  const req = new Request('http://localhost', { method: 'POST', body: new Uint8Array(4097) });
  await assertRejects(() => readPracticeFileBody(req, 4096));
  const valid = new Request('http://localhost', { method: 'POST', body: 'valid' });
  assertEquals(new TextDecoder().decode(await readPracticeFileBody(valid, 4096)), 'valid');
});
Deno.test('delete without sign-in is refused before any storage access', async () => {
  Deno.env.set('SUPABASE_URL', 'http://127.0.0.1:9'); Deno.env.set('SUPABASE_ANON_KEY', 'x'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
  const res = await handlePracticeFiles(new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'delete', attachmentId: crypto.randomUUID() }) }));
  assertEquals(res.status, 401); await res.text();
});
