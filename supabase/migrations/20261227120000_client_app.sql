-- Application mobile : clients, visites, paiements. Tables neuves, aucune donnée existante modifiée.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE TABLE public.app_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text UNIQUE CHECK (ref ~ '^CLI-[0-9]{3,6}$'),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone)<=30),
  email text NOT NULL DEFAULT '' CHECK (char_length(email)<=254),
  address text NOT NULL DEFAULT '' CHECK (char_length(address)<=200),
  city text NOT NULL DEFAULT '' CHECK (char_length(city)<=100),
  ask text NOT NULL DEFAULT '' CHECK (char_length(ask)<=500),
  plan_total_minutes integer CHECK (plan_total_minutes BETWEEN 1 AND 6000),
  plan_left_minutes integer CHECK (plan_left_minutes BETWEEN 0 AND 6000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT app_clients_plan_valid CHECK (
    (plan_total_minutes IS NULL AND plan_left_minutes IS NULL)
    OR (plan_total_minutes IS NOT NULL AND plan_left_minutes IS NOT NULL AND plan_left_minutes<=plan_total_minutes))
);
CREATE TABLE public.app_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.app_clients(id) ON DELETE RESTRICT,
  start_at timestamptz NOT NULL,
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 200),
  tasks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tasks)='array' AND jsonb_array_length(tasks)<=20 AND pg_column_size(tasks)<=12000),
  bring text NOT NULL DEFAULT '' CHECK (char_length(bring)<=500),
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents BETWEEN 0 AND 10000000),
  status text NOT NULL DEFAULT 'prevue' CHECK (status IN ('prevue','terminee','annulee')),
  minutes integer CHECK (minutes BETWEEN 1 AND 1440),
  on_plan boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '' CHECK (char_length(note)<=2000),
  done_at timestamptz,
  done_key uuid, -- même envoi répété : reconnu, jamais compté deux fois
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT app_visits_done_valid CHECK ((status='terminee')=(done_at IS NOT NULL) AND (status<>'terminee' OR minutes IS NOT NULL))
);
CREATE INDEX app_visits_start_idx ON public.app_visits(start_at);
CREATE INDEX app_visits_client_idx ON public.app_visits(client_id,start_at DESC);
CREATE TABLE public.app_payments (
  id uuid PRIMARY KEY, -- fourni par l'appareil : un double envoi ne crée qu'un paiement
  client_id uuid NOT NULL REFERENCES public.app_clients(id) ON DELETE RESTRICT,
  visit_id uuid REFERENCES public.app_visits(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 10000000),
  method text NOT NULL CHECK (method IN ('especes','carte','virement','cheque')),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX app_payments_client_idx ON public.app_payments(client_id,received_at DESC);
CREATE INDEX app_payments_visit_idx ON public.app_payments(visit_id);
CREATE INDEX app_payments_received_idx ON public.app_payments(received_at);

ALTER TABLE public.app_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_clients,public.app_visits,public.app_payments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.app_clients,public.app_visits TO service_role;
GRANT SELECT,INSERT ON TABLE public.app_payments TO service_role;

-- Reste dû = prix des visites non annulées - paiements reçus, jamais négatif.
CREATE FUNCTION public.app_due(p_client uuid) RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT greatest(0,
    coalesce((SELECT sum(price_cents) FROM public.app_visits WHERE client_id=p_client AND status<>'annulee'),0)
    -coalesce((SELECT sum(amount_cents) FROM public.app_payments WHERE client_id=p_client),0))::integer;
$$;
CREATE FUNCTION public.app_client_json(c public.app_clients) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT to_jsonb(c)-'created_at'||jsonb_build_object('due_cents',public.app_due(c.id));
$$;
CREATE FUNCTION public.app_visit_json(v public.app_visits) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT to_jsonb(v)-'created_at'-'done_key'||jsonb_build_object(
    'day',to_char(v.start_at AT TIME ZONE 'Europe/Paris','YYYY-MM-DD'),
    'time',to_char(v.start_at AT TIME ZONE 'Europe/Paris','HH24:MI'),
    'paid_cents',coalesce((SELECT sum(amount_cents) FROM public.app_payments WHERE visit_id=v.id),0));
$$;

CREATE FUNCTION public.app_day(p_day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  WITH b AS (SELECT p_day::timestamp AT TIME ZONE 'Europe/Paris' AS a,(p_day+1)::timestamp AT TIME ZONE 'Europe/Paris' AS z)
  SELECT jsonb_build_object(
    'visits',coalesce((SELECT jsonb_agg(public.app_visit_json(v)||jsonb_build_object('client',public.app_client_json(c)) ORDER BY v.start_at,v.id)
      FROM public.app_visits v JOIN public.app_clients c ON c.id=v.client_id,b WHERE v.start_at>=b.a AND v.start_at<b.z AND v.status<>'annulee'),'[]'::jsonb),
    'received_cents',coalesce((SELECT sum(amount_cents) FROM public.app_payments,b WHERE received_at>=b.a AND received_at<b.z),0),
    'due_cents',coalesce((SELECT sum(public.app_due(id)) FROM public.app_clients),0));
$$;
CREATE FUNCTION public.app_clients_list() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT coalesce(jsonb_agg(public.app_client_json(c) ORDER BY lower(c.name),c.id),'[]'::jsonb) FROM public.app_clients c;
$$;
CREATE FUNCTION public.app_client_get(p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE c public.app_clients;
BEGIN
  SELECT * INTO c FROM public.app_clients WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
  RETURN jsonb_build_object('client',public.app_client_json(c),
    'visits',coalesce((SELECT jsonb_agg(public.app_visit_json(v) ORDER BY v.start_at DESC,v.id) FROM public.app_visits v WHERE v.client_id=p_id),'[]'::jsonb),
    'payments',coalesce((SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('day',to_char(p.received_at AT TIME ZONE 'Europe/Paris','YYYY-MM-DD')) ORDER BY p.received_at DESC,p.id)
      FROM public.app_payments p WHERE p.client_id=p_id),'[]'::jsonb));
END;
$$;

-- p_id NULL : création. Sinon la version lue doit être la version actuelle.
CREATE FUNCTION public.app_client_save(p_id uuid,p_changes jsonb,p_expected timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE c public.app_clients;
BEGIN
  IF p_changes IS NULL OR jsonb_typeof(p_changes)<>'object' OR p_changes='{}'::jsonb
    OR (p_changes-ARRAY['ref','name','phone','email','address','city','ask','plan_total_minutes','plan_left_minutes'])<>'{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid fields' USING ERRCODE='22023';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.app_clients(name) VALUES(coalesce(p_changes->>'name','')) RETURNING * INTO c;
  ELSE
    SELECT * INTO c FROM public.app_clients WHERE id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
    IF p_expected IS NULL OR c.updated_at<>p_expected THEN RAISE EXCEPTION 'Version changed' USING ERRCODE='PT409'; END IF;
  END IF;
  c := jsonb_populate_record(c,p_changes);
  UPDATE public.app_clients SET ref=c.ref,name=c.name,phone=c.phone,email=c.email,address=c.address,city=c.city,ask=c.ask,
    plan_total_minutes=c.plan_total_minutes,plan_left_minutes=c.plan_left_minutes,updated_at=clock_timestamp()
    WHERE id=c.id RETURNING * INTO c;
  RETURN public.app_client_json(c);
END;
$$;

CREATE FUNCTION public.app_visit_save(p_id uuid,p_client uuid,p_start_local timestamp,p_changes jsonb,p_expected timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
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
  IF v.status='annulee' AND EXISTS(SELECT 1 FROM public.app_payments WHERE visit_id=v.id) THEN
    RAISE EXCEPTION 'Visit has payments' USING ERRCODE='P0001';
  END IF;
  UPDATE public.app_visits SET start_at=p_start_local AT TIME ZONE 'Europe/Paris',subject=v.subject,tasks=v.tasks,bring=v.bring,
    price_cents=v.price_cents,status=v.status,updated_at=clock_timestamp() WHERE id=v.id RETURNING * INTO v;
  RETURN public.app_visit_json(v);
END;
$$;

CREATE FUNCTION public.app_payment_add(p_key uuid,p_client uuid,p_visit uuid,p_amount integer,p_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE pay public.app_payments;
BEGIN
  -- Verrou sur le client : deux encaissements simultanés sont traités l'un après l'autre.
  PERFORM 1 FROM public.app_clients WHERE id=p_client FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO pay FROM public.app_payments WHERE id=p_key;
  IF FOUND THEN
    IF pay.client_id=p_client AND pay.amount_cents=p_amount AND pay.method=p_method AND pay.visit_id IS NOT DISTINCT FROM p_visit THEN RETURN to_jsonb(pay); END IF;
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

-- Visite, forfait et paiement : tout est enregistré, ou rien.
CREATE FUNCTION public.app_visit_complete(p_id uuid,p_expected timestamptz,p_minutes integer,p_tasks jsonb,p_note text,p_on_plan boolean,
  p_price integer,p_key uuid,p_amount integer,p_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v public.app_visits; c public.app_clients; owner_id uuid;
BEGIN
  SELECT client_id INTO owner_id FROM public.app_visits WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Visit not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO c FROM public.app_clients WHERE id=owner_id FOR UPDATE;
  SELECT * INTO v FROM public.app_visits WHERE id=p_id FOR UPDATE;
  IF p_key IS NULL THEN RAISE EXCEPTION 'Key required' USING ERRCODE='22023'; END IF;
  IF v.status='terminee' AND v.done_key=p_key THEN RETURN public.app_visit_json(v); END IF;
  IF v.status<>'prevue' THEN RAISE EXCEPTION 'Visit closed' USING ERRCODE='P0001'; END IF;
  IF p_expected IS NULL OR v.updated_at<>p_expected THEN RAISE EXCEPTION 'Version changed' USING ERRCODE='PT409'; END IF;
  IF p_on_plan THEN
    IF p_amount IS NOT NULL OR p_price<>0 THEN RAISE EXCEPTION 'Plan visits are not charged' USING ERRCODE='22023'; END IF;
    IF c.plan_left_minutes IS NULL OR c.plan_left_minutes<p_minutes THEN RAISE EXCEPTION 'Not enough plan time' USING ERRCODE='PT423'; END IF;
    UPDATE public.app_clients SET plan_left_minutes=plan_left_minutes-p_minutes,updated_at=clock_timestamp() WHERE id=c.id;
  END IF;
  UPDATE public.app_visits SET status='terminee',done_at=clock_timestamp(),done_key=p_key,minutes=p_minutes,tasks=p_tasks,note=p_note,on_plan=p_on_plan,
    price_cents=p_price,updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO v;
  IF p_amount IS NOT NULL THEN PERFORM public.app_payment_add(p_key,c.id,p_id,p_amount,p_method); END IF;
  RETURN public.app_visit_json(v);
END;
$$;

DO $rights$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('app_due','app_client_json','app_visit_json','app_day','app_clients_list','app_client_get',
      'app_client_save','app_visit_save','app_payment_add','app_visit_complete') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f);
  END LOOP;
END $rights$;
COMMIT;
