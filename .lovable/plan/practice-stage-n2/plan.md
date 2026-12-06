# Etapa N2 – upozornění v Deníku praxe (návrh, zatím nestavěno)

## Znovu použité mechanismy (ověřeno v kódu)
- Zvonek: tabulka `notifications` (stávající fan-out), push: edge `send-push` (VAPID).
- E-mail: `_shared/email-delivery.ts` (`sendWithRetry`, `reserve_email_send_slot`), `email_log`, `FROM_ADDRESS` jako `send-email`; e-mail žáka jen podle stávajícího nastavení profilu.
- Plán: pg_cron → edge funkce s hlavičkou `X-Cron-Secret` (vzor `auto-reminders-job`, `staff-event-reminders`).
- Plánované dny: SQL `practice_diary_day_planned` (stejné jako deník, svátky/prázdniny).
- Zaměstnavatel: uložený e-mail pracoviště z etapy E (`practice_portal_access.email`).
- Fronta: existující příznak overdue (> 7 dní).

## Etapy stavby (každá samostatně commitnutá)
1. Migrace: `practice_notification_settings` (třída/obor, typ A1/A2/A3/B/C, zapnuto, den, hodina, audit kdo/kdy), `practice_notification_sends` (unikátní typ+příjemce+týden), `practice_notification_runs` (odesláno/přeskočeno/důvod), globální přepínač „Upozornění zapnuta“ = vypnuto, opt-out pracoviště + audit. Rollback SQL.
2. Edge `practice-notifications-job`: výběr příjemců (pravidla A–E, Europe/Prague), idempotence přes unikátní klíč, denní strop e-mailů 80, podepsaný odhlašovací token pro pracoviště, jednotné chyby. A3 okamžité upozornění při vrácení přes stávající `practice_return_week`.
3. UI karta „Upozornění“ v Nastavení praxe (jen OV/vedení/admin), náhledy textů, Obnovit výchozí, přehled posledního běhu.
4. Testy: vitest (pravidla, hodiny vč. přechodu času), Deno (idempotence, strop, odhlášení), mock Resend, prohlížeč 390/1280.
5. Naplánování: cron každou hodinu v celou (24 běhů/den; funkce sama vybere nastavené den/hodinu) – vytvořit až po potvrzení Tyny, jinak jen za vypnutým přepínačem.
