// Session-only drafts of in-progress forms, so a remount (focus return, token refresh) never loses typed data.
// Never store passwords, tokens or other secrets here.
const PREFIX = "bezli:draft:";
export function readFormDraft<T>(key: string): T | null {
  try { const raw = sessionStorage.getItem(PREFIX + key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
}
export function writeFormDraft(key: string, value: unknown) {
  try { sessionStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}
export function clearFormDraft(key: string) {
  try { sessionStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}
