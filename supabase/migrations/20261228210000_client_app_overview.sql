-- Mois, visites à venir et copie des données. Lecture seule : aucune table ni donnée n'est modifiée.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- Déjà gagné mais pas encore payé : seules les visites terminées comptent, contrairement à app_due.
CREATE FUNCTION public.app_owed(p_client uuid) RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT greatest(0,
    coalesce((SELECT sum(price_cents) FROM public.app_visits WHERE client_id=p_client AND status='terminee'),0)
    -coalesce((SELECT sum(amount_cents) FROM public.app_payments WHERE client_id=p_client AND cancelled_at IS NULL),0))::integer;
$$;
CREATE FUNCTION public.app_upcoming() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT jsonb_build_object(
    'visits',coalesce((SELECT jsonb_agg(public.app_visit_json(v)||jsonb_build_object('client',public.app_client_json(c)) ORDER BY v.start_at,v.id)
      FROM public.app_visits v JOIN public.app_clients c ON c.id=v.client_id WHERE v.status='prevue'),'[]'::jsonb),
    'owed',coalesce((SELECT jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'city',o.city,'owed_cents',o.owed) ORDER BY o.owed DESC,lower(o.name),o.id)
      FROM (SELECT c.id,c.name,c.city,public.app_owed(c.id) AS owed FROM public.app_clients c) o WHERE o.owed>0),'[]'::jsonb));
$$;
CREATE FUNCTION public.app_month(p_month date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  WITH b AS (SELECT date_trunc('month',p_month::timestamp) AT TIME ZONE 'Europe/Paris' AS a,
      (date_trunc('month',p_month::timestamp)+interval '1 month') AT TIME ZONE 'Europe/Paris' AS z),
    p AS (SELECT pay.id,pay.client_id,pay.amount_cents,pay.method,pay.received_at,c.name FROM public.app_payments pay JOIN public.app_clients c ON c.id=pay.client_id,b
      WHERE pay.received_at>=b.a AND pay.received_at<b.z AND pay.cancelled_at IS NULL)
  SELECT jsonb_build_object(
    'received_cents',coalesce((SELECT sum(amount_cents) FROM p),0),
    'methods',coalesce((SELECT jsonb_object_agg(m.method,m.total) FROM (SELECT method,sum(amount_cents) AS total FROM p GROUP BY method) m),'{}'::jsonb),
    'payments',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'client_id',client_id,'client_name',name,'amount_cents',amount_cents,'method',method,
      'day',to_char(received_at AT TIME ZONE 'Europe/Paris','YYYY-MM-DD')) ORDER BY received_at DESC,id) FROM p),'[]'::jsonb));
$$;
-- Copie complète, paiements annulés et réouvertures compris : elle doit permettre de tout remettre en place.
CREATE FUNCTION public.app_export() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT jsonb_build_object('exported_at',now(),
    'clients',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY lower(c.name),c.id) FROM public.app_clients c),'[]'::jsonb),
    'visits',coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.start_at DESC,v.id) FROM public.app_visits v),'[]'::jsonb),
    'payments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.received_at DESC,p.id) FROM public.app_payments p),'[]'::jsonb),
    'reopenings',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at,r.id) FROM public.app_reopenings r),'[]'::jsonb));
$$;
REVOKE ALL ON FUNCTION public.app_owed(uuid),public.app_upcoming(),public.app_month(date),public.app_export() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_owed(uuid),public.app_upcoming(),public.app_month(date),public.app_export() TO service_role;
COMMIT;
