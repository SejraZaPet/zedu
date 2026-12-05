import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { constantDigestEqual, newWorkplaceToken, prepareWorkplaceEmailCode, workplaceCodeUsable, workplaceInvitationUsable, workplacePinUsable, workplaceReminderDue, workplaceSecretDigest, workplaceSessionUsable, WorkplaceIdentity } from './practice-workplace-access.ts';
const pepper = 'test-only-pepper-not-a-production-secret-0000';
Deno.test('unused invitation expires at 14 days, accepted/revoked cannot be replayed', () => {
  assertEquals(workplaceInvitationUsable(0, 14 * 86400000 - 1, null, false), true);
  assertEquals(workplaceInvitationUsable(0, 14 * 86400000, null, false), false);
  assertEquals(workplaceInvitationUsable(0, 1, 1, false), false);
  assertEquals(workplaceInvitationUsable(0, 1, null, true), false);
});
Deno.test('email code lasts 10 minutes, used code cannot be replayed', () => {
  assertEquals(workplaceCodeUsable(0, 599999, null, 0), true);
  assertEquals(workplaceCodeUsable(0, 600000, null, 0), false);
  assertEquals(workplaceCodeUsable(0, 1, 1, 0), false);
});
Deno.test('PIN locks after 5 failures and revoked access is unusable', () => {
  assertEquals(workplacePinUsable(4, false, false), true);
  assertEquals(workplacePinUsable(5, false, false), false);
  assertEquals(workplacePinUsable(0, true, false), false);
  assertEquals(workplacePinUsable(0, false, true), false);
});
Deno.test('session immediately denied after revocation; inactivity default 30 minutes', () => {
  assertEquals(workplaceSessionUsable(0, 1, true), false);
  assertEquals(workplaceSessionUsable(0, 1799999, false), true);
  assertEquals(workplaceSessionUsable(0, 1800000, false), false);
});
Deno.test('tokens random, scoped digests only, no readable secret in stored digest', async () => {
  const first = newWorkplaceToken(); const second = newWorkplaceToken();
  assertEquals(first.length, 64); assertEquals(first === second, false);
  const a = await workplaceSecretDigest(pepper, 'code:a', '123456');
  const b = await workplaceSecretDigest(pepper, 'code:b', '123456');
  assertEquals(a === b, false); assertEquals(a.includes('123456'), false);
  assertEquals(constantDigestEqual(a, a), true); assertEquals(constantDigestEqual(a, b), false);
});
Deno.test('first login requires name and both consents', () => {
  const valid = { email: 'test@example.invalid', responsibleName: 'Testovací osoba', termsAccepted: true, privacyAcknowledged: true };
  assertEquals(WorkplaceIdentity.safeParse(valid).success, true);
  assertEquals(WorkplaceIdentity.safeParse({ ...valid, responsibleName: '' }).success, false);
  assertEquals(WorkplaceIdentity.safeParse({ ...valid, termsAccepted: false }).success, false);
  assertEquals(WorkplaceIdentity.safeParse({ ...valid, privacyAcknowledged: false }).success, false);
});
Deno.test('unconfigured transport never sends or issues code; dry-run captures only in memory', async () => {
  let calls = 0;
  const unavailable = await prepareWorkplaceEmailCode({ available: false, sendCode: async () => { calls++; } }, 'test@example.invalid', 'challenge', pepper, 0);
  assertEquals(unavailable.enabled, false); assertEquals(calls, 0);
  let captured = '';
  const result = await prepareWorkplaceEmailCode({ available: true, sendCode: async input => { captured = input.code; } }, 'test@example.invalid', 'challenge', pepper, 0);
  assertEquals(result.enabled, true); if (!result.enabled) throw new Error('Missing test code');
  assertEquals(result.expiresAt, 600000); assertEquals(captured.length, 6);
  assertEquals(await workplaceSecretDigest(pepper, 'code:challenge', captured), result.digest);
  await assertRejects(() => prepareWorkplaceEmailCode({ available: true, sendCode: async () => {} }, 'invalid', 'challenge', pepper, 0));
});
Deno.test('Friday reminder only with pending weeks and no unsubscribe', () => {
  assertEquals(workplaceReminderDue(1, false, 5), true);
  assertEquals(workplaceReminderDue(0, false, 5), false);
  assertEquals(workplaceReminderDue(1, true, 5), false);
  assertEquals(workplaceReminderDue(1, false, 4), false);
});