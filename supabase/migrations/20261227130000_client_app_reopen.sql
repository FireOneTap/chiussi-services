-- Rouvrir une visite terminée par erreur. Rien n'est effacé : le paiement est marqué annulé et l'ancienne visite est conservée.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

ALTER TABLE public.app_payments ADD COLUMN cancelled_at timestamptz;
GRANT UPDATE (cancelled_at) ON public.app_payments TO service_role;
CREATE TABLE public.app_reopenings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES public.app_visits(id) ON DELETE RESTRICT,
  before jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX app_reopenings_visit_idx ON public.app_reopenings(visit_id);
ALTER TABLE public.app_reopenings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_reopenings FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON TABLE public.app_reopenings TO service_role;

-- Un paiement annulé ne compte plus nulle part.
CREATE OR REPLACE FUNCTION public.app_due(p_client uuid) RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT greatest(0,
    coalesce((SELECT sum(price_cents) FROM public.app_visits WHERE client_id=p_client AND status<>'annulee'),0)
    -coalesce((SELECT sum(amount_cents) FROM public.app_payments WHERE client_id=p_client AND cancelled_at IS NULL),0))::integer;
$$;
CREATE OR REPLACE FUNCTION public.app_visit_json(v public.app_visits) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT to_jsonb(v)-'created_at'-'done_key'||jsonb_build_object(
    'day',to_char(v.start_at AT TIME ZONE 'Europe/Paris','YYYY-MM-DD'),
    'time',to_char(v.start_at AT TIME ZONE 'Europe/Paris','HH24:MI'),
    'paid_cents',coalesce((SELECT sum(amount_cents) FROM public.app_payments WHERE visit_id=v.id AND cancelled_at IS NULL),0));
$$;
CREATE OR REPLACE FUNCTION public.app_day(p_day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  WITH b AS (SELECT p_day::timestamp AT TIME ZONE 'Europe/Paris' AS a,(p_day+1)::timestamp AT TIME ZONE 'Europe/Paris' AS z)
  SELECT jsonb_build_object(
    'visits',coalesce((SELECT jsonb_agg(public.app_visit_json(v)||jsonb_build_object('client',public.app_client_json(c)) ORDER BY v.start_at,v.id)
      FROM public.app_visits v JOIN public.app_clients c ON c.id=v.client_id,b WHERE v.start_at>=b.a AND v.start_at<b.z AND v.status<>'annulee'),'[]'::jsonb),
    'received_cents',coalesce((SELECT sum(amount_cents) FROM public.app_payments,b WHERE received_at>=b.a AND received_at<b.z AND cancelled_at IS NULL),0),
    'due_cents',coalesce((SELECT sum(public.app_due(id)) FROM public.app_clients),0));
$$;
CREATE OR REPLACE FUNCTION public.app_client_get(p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE c public.app_clients;
BEGIN
  SELECT * INTO c FROM public.app_clients WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
  RETURN jsonb_build_object('client',public.app_client_json(c),
    'visits',coalesce((SELECT jsonb_agg(public.app_visit_json(v) ORDER BY v.start_at DESC,v.id) FROM public.app_visits v WHERE v.client_id=p_id),'[]'::jsonb),
    'payments',coalesce((SELECT jsonb_agg(to_jsonb(p)-'cancelled_at'||jsonb_build_object('day',to_char(p.received_at AT TIME ZONE 'Europe/Paris','YYYY-MM-DD')) ORDER BY p.received_at DESC,p.id)
      FROM public.app_payments p WHERE p.client_id=p_id AND p.cancelled_at IS NULL),'[]'::jsonb));
END;
$$;
CREATE OR REPLACE FUNCTION public.app_visit_save(p_id uuid,p_client uuid,p_start_local timestamp,p_changes jsonb,p_expected timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v public.app_visits;
BEGIN
  IF p_start_local IS NULL OR p_changes IS NULL OR jsonb_typeof(p_changes)<>'object'
    OR (p_changes-ARRAY['subject','tasks','bring','price_cents','status'])<>'{}'::jsonb
    OR coalesce(p_changes->>'status','prevue') NOT IN ('prevue','annulee') THEN
    RAISE EXCEPTION 'Invalid fields' USING ERRCODE='22023';
  END IF;
  IF p_id IS NULL THEN
    PERFORM 1 FROM public.app_clients WHERE id=p_client;
    IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
    INSERT INTO public.app_visits(client_id,start_at,subject) VALUES(p_client,p_start_local AT TIME ZONE 'Europe/Paris',coalesce(p_changes->>'subject','')) RETURNING * INTO v;
  ELSE
    SELECT * INTO v FROM public.app_visits WHERE id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Visit not found' USING ERRCODE='P0002'; END IF;
    IF p_expected IS NULL OR v.updated_at<>p_expected THEN RAISE EXCEPTION 'Version changed' USING ERRCODE='PT409'; END IF;
    IF v.status<>'prevue' THEN RAISE EXCEPTION 'Visit closed' USING ERRCODE='P0001'; END IF;
  END IF;
  v := jsonb_populate_record(v,p_changes);
  IF v.status='annulee' AND EXISTS(SELECT 1 FROM public.app_payments WHERE visit_id=v.id AND cancelled_at IS NULL) THEN
    RAISE EXCEPTION 'Visit has payments' USING ERRCODE='P0001';
  END IF;
  UPDATE public.app_visits SET start_at=p_start_local AT TIME ZONE 'Europe/Paris',subject=v.subject,tasks=v.tasks,bring=v.bring,
    price_cents=v.price_cents,status=v.status,updated_at=clock_timestamp() WHERE id=v.id RETURNING * INTO v;
  RETURN public.app_visit_json(v);
END;
$$;
CREATE OR REPLACE FUNCTION public.app_payment_add(p_key uuid,p_client uuid,p_visit uuid,p_amount integer,p_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE pay public.app_payments;
BEGIN
  -- Verrou sur le client : deux encaissements simultanés sont traités l'un après l'autre.
  PERFORM 1 FROM public.app_clients WHERE id=p_client FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO pay FROM public.app_payments WHERE id=p_key;
  IF FOUND THEN
    IF pay.cancelled_at IS NULL AND pay.client_id=p_client AND pay.amount_cents=p_amount AND pay.method=p_method AND pay.visit_id IS NOT DISTINCT FROM p_visit THEN RETURN to_jsonb(pay); END IF;
    RAISE EXCEPTION 'Key already used' USING ERRCODE='PT409';
  END IF;
  IF p_visit IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.app_visits WHERE id=p_visit AND client_id=p_client AND status<>'annulee') THEN
    RAISE EXCEPTION 'Visit mismatch' USING ERRCODE='22023';
  END IF;
  IF p_amount>public.app_due(p_client) THEN RAISE EXCEPTION 'Amount above due' USING ERRCODE='PT422'; END IF;
  INSERT INTO public.app_payments(id,client_id,visit_id,amount_cents,method) VALUES(p_key,p_client,p_visit,p_amount,p_method) RETURNING * INTO pay;
  RETURN to_jsonb(pay);
END;
$$;

CREATE FUNCTION public.app_visit_reopen(p_id uuid,p_expected timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v public.app_visits; owner_id uuid;
BEGIN
  SELECT client_id INTO owner_id FROM public.app_visits WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Visit not found' USING ERRCODE='P0002'; END IF;
  -- Même ordre de verrous que la fin de visite : client, puis visite.
  PERFORM 1 FROM public.app_clients WHERE id=owner_id FOR UPDATE;
  SELECT * INTO v FROM public.app_visits WHERE id=p_id FOR UPDATE;
  IF v.status='prevue' THEN RETURN public.app_visit_json(v); END IF; -- déjà rouverte : un second envoi ne change rien
  IF v.status<>'terminee' THEN RAISE EXCEPTION 'Visit cancelled' USING ERRCODE='P0001'; END IF;
  IF p_expected IS NULL OR v.updated_at<>p_expected THEN RAISE EXCEPTION 'Version changed' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.app_reopenings(visit_id,before) VALUES(p_id,to_jsonb(v)||jsonb_build_object('payments',
    coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM public.app_payments p WHERE p.visit_id=p_id AND p.cancelled_at IS NULL),'[]'::jsonb)));
  UPDATE public.app_payments SET cancelled_at=clock_timestamp() WHERE visit_id=p_id AND cancelled_at IS NULL;
  IF v.on_plan THEN
    UPDATE public.app_clients SET plan_left_minutes=least(plan_total_minutes,plan_left_minutes+v.minutes),updated_at=clock_timestamp()
      WHERE id=owner_id AND plan_left_minutes IS NOT NULL;
  END IF;
  UPDATE public.app_visits SET status='prevue',done_at=NULL,done_key=NULL,minutes=NULL,on_plan=false,updated_at=clock_timestamp()
    WHERE id=p_id RETURNING * INTO v;
  RETURN public.app_visit_json(v);
END;
$$;
REVOKE ALL ON FUNCTION public.app_visit_reopen(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_visit_reopen(uuid,timestamptz) TO service_role;
COMMIT;
