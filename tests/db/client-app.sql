-- Synthetic data only. All changes are rolled back.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE c jsonb; cid uuid; v jsonb; w jsonb; d jsonb; k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid(); base integer; n bigint;
BEGIN
  base := (public.app_day('2030-07-01')->>'due_cents')::int;
  c := public.app_client_save(NULL,'{"name":"Essai Client","plan_total_minutes":150,"plan_left_minutes":100}',NULL); cid := (c->>'id')::uuid;
  v := public.app_visit_save(NULL,cid,'2030-07-01 14:00','{"subject":"Essai","price_cents":6000,"tasks":[{"t":"A","done":false}]}',NULL);
  ASSERT v->>'time'='14:00' AND v->>'day'='2030-07-01', 'Paris summer time';
  ASSERT (SELECT start_at='2030-07-01T12:00:00Z' FROM public.app_visits WHERE id=(v->>'id')::uuid), 'UTC storage';
  w := public.app_visit_save(NULL,cid,'2030-01-01 00:30','{"subject":"Nuit"}',NULL);
  ASSERT jsonb_array_length(public.app_day('2030-01-01')->'visits')=1 AND jsonb_array_length(public.app_day('2029-12-31')->'visits')=0, 'Day limits follow Paris';
  ASSERT (public.app_day('2030-07-01')->>'due_cents')::int=base+6000, 'Due total';
  BEGIN PERFORM public.app_client_save(cid,'{"city":"X"}','2020-01-01'); RAISE EXCEPTION 'stale accepted'; EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN PERFORM public.app_client_save(cid,'{"id":"00000000-0000-4000-8000-000000000000"}',(c->>'updated_at')::timestamptz); RAISE EXCEPTION 'id accepted'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  -- Trop payé : tout est annulé, la visite reste prévue.
  BEGIN PERFORM public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[]','',false,6000,k,6001,'especes'); RAISE EXCEPTION 'overpaid'; EXCEPTION WHEN SQLSTATE 'PT422' THEN NULL; END;
  ASSERT (SELECT status='prevue' FROM public.app_visits WHERE id=(v->>'id')::uuid), 'Atomic failure';
  PERFORM public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[{"t":"A","done":true}]','ok',false,6000,k,4050,'especes');
  PERFORM public.app_visit_complete((v->>'id')::uuid,(v->>'updated_at')::timestamptz,60,'[]','',false,6000,k,4050,'especes');
  SELECT count(*) INTO n FROM public.app_payments WHERE client_id=cid; ASSERT n=1, 'Retry must not pay twice';
  ASSERT public.app_due(cid)=1950, 'Partial payment';
  BEGIN PERFORM public.app_visit_complete((v->>'id')::uuid,now(),60,'[]','',false,6000,k2,NULL,NULL); RAISE EXCEPTION 'closed twice'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM='closed twice' THEN RAISE EXCEPTION 'Second completion accepted' USING ERRCODE='XX000'; END IF; END;
  -- Forfait : refus au-delà du temps restant, décompte unique.
  BEGIN PERFORM public.app_visit_complete((w->>'id')::uuid,(w->>'updated_at')::timestamptz,101,'[]','',true,0,k2,NULL,NULL); RAISE EXCEPTION 'plan exceeded'; EXCEPTION WHEN SQLSTATE 'PT423' THEN NULL; END;
  PERFORM public.app_visit_complete((w->>'id')::uuid,(w->>'updated_at')::timestamptz,60,'[]','',true,0,k2,NULL,NULL);
  PERFORM public.app_visit_complete((w->>'id')::uuid,(w->>'updated_at')::timestamptz,60,'[]','',true,0,k2,NULL,NULL);
  ASSERT (SELECT plan_left_minutes=40 FROM public.app_clients WHERE id=cid), 'Plan counted once';
  k := gen_random_uuid();
  PERFORM public.app_payment_add(k,cid,NULL,1950,'virement'); PERFORM public.app_payment_add(k,cid,NULL,1950,'virement');
  ASSERT public.app_due(cid)=0, 'Paid in full';
  BEGIN PERFORM public.app_payment_add(k,cid,NULL,100,'virement'); RAISE EXCEPTION 'key reused'; EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN DELETE FROM public.app_payments; RAISE EXCEPTION 'delete allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  d := public.app_client_get(cid);
  ASSERT jsonb_array_length(d->'visits')=2 AND jsonb_array_length(d->'payments')=2, 'Full file';
END;
$$;
RESET ROLE;
DO $$ BEGIN
  ASSERT NOT has_function_privilege('anon','public.app_clients_list()','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.app_client_get(uuid)','EXECUTE');
  ASSERT NOT has_table_privilege('anon','public.app_clients','SELECT') AND NOT has_table_privilege('authenticated','public.app_payments','SELECT');
END $$;
ROLLBACK;
