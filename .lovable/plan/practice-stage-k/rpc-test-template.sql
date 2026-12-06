-- Spustit s oprávněním authenticated/service_role. Identita se předává JWT claims.
-- Testovaná data se nemění; transakce se vždy vrátí.
BEGIN;
SELECT set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
SELECT * FROM public.my_practice_workplace_info('CLASS_UUID');
ROLLBACK;
