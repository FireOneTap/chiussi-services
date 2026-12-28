-- Synthetic data only. All changes are rolled back.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE cid uuid; v jsonb; w jsonb; k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid();
BEGIN
  cid := (public.app_client_save(NULL,'{"name":"Essai Mois"}',NULL)->>'id')::uuid;
  v := public.app_visit_save(NULL,cid,'2031-03-10 14:00','{"subject":"Prévue","price_cents":9000}',NULL);
  ASSERT public.app_due(cid)=9000 AND public.app_owed(cid)=0, 'A planned visit is not owed yet';
  ASSERT EXISTS(SELECT 1 FROM jsonb_array_elements(public.app_upcoming()->'visits') x WHERE x->>'id'=v->>'id' AND x->'client'->>'name'='Essai Mois'), 'Planned visit listed';
  ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.app_upcoming()->'owed') x WHERE x->>'id'=cid::text), 'No early reminder';
  PERFORM pg_sleep(0.01);
  w := public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[]','',false,9000,k,4000,'especes');
  ASSERT public.app_owed(cid)=5000, 'Remainder owed';
  ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.app_upcoming()->'visits') x WHERE x->>'id'=v->>'id'), 'Closed visit not upcoming';
  ASSERT (SELECT (x->>'owed_cents')::int=5000 FROM jsonb_array_elements(public.app_upcoming()->'owed') x WHERE x->>'id'=cid::text), 'Client listed as owing';
  PERFORM public.app_payment_add(k2,cid,NULL,2500,'carte');
END $$;
RESET ROLE;
-- Bornes du mois à l'heure de Paris : 23 h 30 UTC le 28 février est déjà le 1er mars.
UPDATE public.app_payments SET received_at='2031-02-28 23:30+00' WHERE amount_cents=4000 AND client_id IN (SELECT id FROM public.app_clients WHERE name='Essai Mois');
UPDATE public.app_payments SET received_at='2031-03-31 22:30+00' WHERE amount_cents=2500 AND client_id IN (SELECT id FROM public.app_clients WHERE name='Essai Mois');
SET LOCAL ROLE service_role;
DO $$
DECLARE m jsonb; e jsonb;
BEGIN
  m := public.app_month('2031-03-15');
  ASSERT (m->>'received_cents')::int=4000 AND (m->'methods'->>'especes')::int=4000 AND m->'payments'->0->>'day'='2031-03-01' AND m->'payments'->0->>'client_name'='Essai Mois', 'March in Paris time';
  ASSERT (public.app_month('2031-04-01')->>'received_cents')::int=2500, 'April in Paris time';
  ASSERT public.app_month('2032-01-01')='{"received_cents":0,"methods":{},"payments":[]}'::jsonb, 'Empty month';
  UPDATE public.app_payments SET cancelled_at=now() WHERE amount_cents=4000 AND client_id IN (SELECT id FROM public.app_clients WHERE name='Essai Mois');
  ASSERT (public.app_month('2031-03-01')->>'received_cents')::int=0, 'Cancelled payment not counted';
  e := public.app_export();
  ASSERT jsonb_array_length(e->'clients')=(SELECT count(*) FROM public.app_clients) AND jsonb_array_length(e->'visits')=(SELECT count(*) FROM public.app_visits)
    AND jsonb_array_length(e->'payments')=(SELECT count(*) FROM public.app_payments) AND jsonb_array_length(e->'reopenings')=(SELECT count(*) FROM public.app_reopenings), 'Complete copy';
END $$;
RESET ROLE;
DO $$ DECLARE f text; r text; BEGIN
  FOREACH f IN ARRAY ARRAY['app_owed(uuid)','app_upcoming()','app_month(date)','app_export()'] LOOP
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP ASSERT NOT has_function_privilege(r,'public.'||f,'EXECUTE'), f||' closed to '||r; END LOOP;
  END LOOP;
END $$;
ROLLBACK;
