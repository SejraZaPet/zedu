// Czech one-time code e-mail; the logged copy never contains the code.
export const OTP_SUBJECT = 'Bezli – váš přihlašovací kód pro deník praxe';
export const FROM_ADDRESS = 'Bezli <noreply@bezli.cz>';
export function otpEmail(code: string) {
  const text = `Dobrý den,\n\nváš přihlašovací kód pro deník praxe Bezli je: ${code}\n\nKód platí 10 minut a lze ho použít jen jednou.\n\nPokud jste o kód nežádali, ignorujte tento e-mail.\n\nBezli`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#1f2937"><p>Dobrý den,</p><p>váš přihlašovací kód pro deník praxe Bezli je:</p><p style="font-size:30px;font-weight:700;letter-spacing:6px">${code}</p><p>Kód platí 10 minut a lze ho použít jen jednou.</p><p>Pokud jste o kód nežádali, ignorujte tento e-mail.</p><p>Bezli</p></div>`;
  return { text, html };
}
export const maskedLogCopy = () => otpEmail('••••••');
export const blockedRecipient = (to: string) => /@(demo\.bezli\.cz|preview\.invalid)$/i.test(to.trim());
