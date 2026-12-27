-- Synthetic data only. All changes are rolled back.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE c jsonb; cid uuid; v jsonb; w jsonb; o jsonb; k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid(); base integer;
BEGIN
  base := (public.app_day((now() AT TIME ZONE 'Europe/Paris')::date)->>'received_cents')::int;
  c := public.app_client_save(NULL,'{"name":"Essai Réouverture","plan_total_minutes":150,"plan_left_minutes":100}',NULL); cid := (c->>'id')::uuid;
  v := public.app_visit_save(NULL,cid,'2030-07-01 14:00','{"subject":"Essai","price_cents":6000}',NULL);
  PERFORM pg_sleep(0.01);
  w := public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[{"t":"A","done":true}]','note',false,6000,k,4050,'carte');
  BEGIN PERFORM public.app_visit_reopen((v->>'id')::uuid,(v->>'updated_at')::timestamptz); RAISE EXCEPTION 'stale accepted'; EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM pg_sleep(0.01);
  o := public.app_visit_reopen((v->>'id')::uuid,(w->>'updated_at')::timestamptz);
  ASSERT o->>'status'='prevue' AND o->'minutes'='null'::jsonb AND o->>'note'='note' AND (o->>'paid_cents')::int=0 AND (o->>'price_cents')::int=6000, 'Visit planned again, input kept';
  ASSERT public.app_due(cid)=6000, 'Payment no longer counted';
  ASSERT (public.app_day((now() AT TIME ZONE 'Europe/Paris')::date)->>'received_cents')::int=base, 'Day total restored';
  ASSERT jsonb_array_length(public.app_client_get(cid)->'payments')=0, 'Cancelled payment hidden';
  ASSERT (SELECT cancelled_at IS NOT NULL FROM public.app_payments WHERE id=k), 'Payment row kept';
  ASSERT (SELECT count(*)=1 FROM public.app_reopenings WHERE visit_id=(v->>'id')::uuid AND before->>'minutes'='60' AND jsonb_array_length(before->'payments')=1), 'Trace kept';
  PERFORM public.app_visit_reopen((v->>'id')::uuid,(w->>'updated_at')::timestamptz);
  ASSERT (SELECT count(*)=1 FROM public.app_reopenings WHERE visit_id=(v->>'id')::uuid), 'Retry changes nothing';
  BEGIN PERFORM public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[]','',false,6000,k,4050,'carte'); RAISE EXCEPTION 'old send accepted'; EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  -- Terminée de nouveau, cette fois sur le forfait : le temps est pris puis rendu une seule fois.
  PERFORM pg_sleep(0.01);
  w := public.app_visit_complete((v->>'id')::uuid,(o->>'updated_at')::timestamptz,60,'[]','',true,0,k2,NULL,NULL);
  ASSERT (SELECT plan_left_minutes=40 FROM public.app_clients WHERE id=cid), 'Plan used';
  PERFORM pg_sleep(0.01);
  o := public.app_visit_reopen((v->>'id')::uuid,(w->>'updated_at')::timestamptz);
  PERFORM public.app_visit_reopen((v->>'id')::uuid,(w->>'updated_at')::timestamptz);
  ASSERT (SELECT plan_left_minutes=100 FROM public.app_clients WHERE id=cid) AND NOT (o->>'on_plan')::boolean, 'Plan restored once';
  o := public.app_visit_save((v->>'id')::uuid,NULL,'2030-07-01 14:00','{"status":"annulee"}',(o->>'updated_at')::timestamptz);
  ASSERT o->>'status'='annulee', 'A cancelled payment does not block cancellation';
  BEGIN PERFORM public.app_visit_reopen((v->>'id')::uuid,(o->>'updated_at')::timestamptz); RAISE EXCEPTION 'cancelled reopened' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  BEGIN UPDATE public.app_payments SET amount_cents=1; RAISE EXCEPTION 'amount editable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
RESET ROLE;
DO $$ BEGIN
  ASSERT NOT has_function_privilege('anon','public.app_visit_reopen(uuid,timestamptz)','EXECUTE') AND NOT has_function_privilege('authenticated','public.app_visit_reopen(uuid,timestamptz)','EXECUTE');
  ASSERT NOT has_table_privilege('anon','public.app_reopenings','SELECT') AND NOT has_table_privilege('authenticated','public.app_reopenings','SELECT');
END $$;
ROLLBACK;
