import { z } from 'npm:zod@4';

// Preparatory server rules; not an authentication endpoint or persistent rate limiter.
export const WORKPLACE_INVITATION_MS = 14 * 86400000;
export const WORKPLACE_CODE_MS = 10 * 60000;
export const WORKPLACE_PIN_MAX_ATTEMPTS = 5;
export const WORKPLACE_IDLE_MS = 30 * 60000;
export const WorkplaceIdentity = z.object({
  email: z.string().trim().email().max(254),
  responsibleName: z.string().trim().min(2).max(120),
  termsAccepted: z.literal(true), privacyAcknowledged: z.literal(true),
}).strict();

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
export function newWorkplaceToken(): string { return hex(crypto.getRandomValues(new Uint8Array(32))); }
/** HMAC, not a bare six-digit hash: caller supplies a server-only pepper. */
export async function workplaceSecretDigest(pepper: string, scope: string, secret: string): Promise<string> {
  if (pepper.length < 32 || !scope || !secret) throw new Error('Invalid secret configuration');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${scope}\0${secret}`))));
}
export function constantDigestEqual(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  let difference = 0; for (let i = 0; i < 64; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
function randomDigits(digits: number) {
  const modulus = 10 ** digits; const cutoff = Math.floor(4294967296 / modulus) * modulus;
  let value: number; do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= cutoff);
  return String(value % modulus).padStart(digits, '0');
}
export const newWorkplaceCode = () => randomDigits(6);
export const newWorkplacePin = () => randomDigits(8);
export function workplaceInvitationUsable(createdAt: number, now: number, acceptedAt: number | null, revoked: boolean) {
  return !revoked && acceptedAt === null && now >= createdAt && now < createdAt + WORKPLACE_INVITATION_MS;
}
export function workplaceCodeUsable(createdAt: number, now: number, usedAt: number | null, attempts: number) {
  return usedAt === null && Number.isInteger(attempts) && attempts >= 0 && attempts < 5 && now >= createdAt && now < createdAt + WORKPLACE_CODE_MS;
}
export function workplacePinUsable(attempts: number, locked: boolean, revoked: boolean) {
  return !locked && !revoked && Number.isInteger(attempts) && attempts >= 0 && attempts < WORKPLACE_PIN_MAX_ATTEMPTS;
}
export function workplaceSessionUsable(lastActivity: number, now: number, revoked: boolean) {
  return !revoked && now >= lastActivity && now < lastActivity + WORKPLACE_IDLE_MS;
}
export interface WorkplaceMailTransport {
  available: boolean;
  sendCode(input: { email: string; code: string; idempotencyKey: string }): Promise<void>;
}
/** Missing verified mail transport means no usable challenge is issued. Test transport captures in memory only. */
export async function prepareWorkplaceEmailCode(transport: WorkplaceMailTransport, email: string, challengeId: string, pepper: string, now: number) {
  if (!transport.available) return { enabled: false as const };
  const target = z.string().email().max(254).parse(email);
  const code = newWorkplaceCode();
  const digest = await workplaceSecretDigest(pepper, `code:${challengeId}`, code);
  await transport.sendCode({ email: target, code, idempotencyKey: `practice-code:${challengeId}` });
  return { enabled: true as const, digest, expiresAt: now + WORKPLACE_CODE_MS };
}
export function workplaceReminderDue(pendingWeeks: number, optedOut: boolean, dayInPrague: number) {
  return pendingWeeks > 0 && !optedOut && dayInPrague === 5;
}