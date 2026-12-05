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