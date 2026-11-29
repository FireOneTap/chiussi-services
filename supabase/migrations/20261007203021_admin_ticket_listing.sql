BEGIN;

CREATE INDEX IF NOT EXISTS tickets_active_created_idx ON public.tickets(created_at DESC,id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS tickets_trash_created_idx ON public.tickets(created_at DESC,id DESC) WHERE deleted_at IS NOT NULL;

CREATE FUNCTION public.admin_list_tickets(
  p_query text DEFAULT '', p_status text DEFAULT 'all', p_service text DEFAULT 'all',
  p_follow_up boolean DEFAULT false, p_sort text DEFAULT 'recent', p_view text DEFAULT 'active',
  p_page integer DEFAULT 1, p_limit integer DEFAULT 25
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb; phone_query text;
BEGIN
  IF p_page IS NULL OR p_page<1 OR p_page>10000 OR p_limit IS NULL OR p_limit<1 OR p_limit>1000
    OR p_query IS NULL OR char_length(p_query)>240
    OR p_status IS NULL OR p_status NOT IN ('all','active','nouveau','contacté','planifié','en cours','terminé','annulé')
    OR p_service IS NULL OR p_service NOT IN ('all','Particulier','Professionnel','Administratif')
    OR p_sort IS NULL OR p_sort NOT IN ('recent','oldest','follow-up')
    OR p_view IS NULL OR p_view NOT IN ('active','trash') OR p_follow_up IS NULL THEN
    RAISE EXCEPTION 'Invalid ticket filters' USING ERRCODE='22023';
  END IF;
  phone_query := regexp_replace(p_query,'[[:space:].()-]','','g');
  WITH matched AS MATERIALIZED (
    SELECT t.* FROM public.tickets t
    WHERE ((p_view='active' AND t.deleted_at IS NULL) OR (p_view='trash' AND t.deleted_at IS NOT NULL))
      AND (p_status='all' OR (p_status='active' AND t.status NOT IN ('terminé','annulé')) OR t.status=p_status)
      AND (p_service='all' OR t.service_type=p_service)
      AND (NOT p_follow_up OR (t.status NOT IN ('terminé','annulé') AND t.follow_up_at<=now()))
      AND (p_query='' OR position(p_query IN replace(replace(translate(lower(
        coalesce(t.full_name,'') || ' ' || coalesce(t.city,'') || ' ' || coalesce(t.email,'') || ' ' || coalesce(t.phone,'')),
        'àáâäãåçèéêëìíîïñòóôöõùúûüýÿ','aaaaaaceeeeiiiinooooouuuuyy'),'œ','oe'),'æ','ae'))>0
        OR (phone_query ~ '^\+?[0-9]+$' AND position(phone_query IN regexp_replace(coalesce(t.phone,''),'[[:space:].()-]','','g'))>0))
  ), total AS (SELECT count(*) n FROM matched), paging AS (
    SELECT n,least(p_page,greatest(1,ceil(n::numeric/p_limit)::integer)) actual_page FROM total
  ), page_rows AS (
    SELECT t.id,t.full_name,t.email,t.phone,t.city,t.description,t.service_type,t.status,t.created_at,
      t.internal_notes,t.follow_up_at,t.updated_at,t.deleted_at,
      (SELECT count(*) FROM public.appointments a WHERE a.ticket_id=t.id) appointment_count,
      row_number() OVER (ORDER BY
        CASE WHEN p_sort='follow-up' THEN t.follow_up_at END ASC NULLS LAST,
        CASE WHEN p_sort='oldest' THEN t.created_at END ASC,
        CASE WHEN p_sort='recent' THEN t.created_at END DESC,t.id DESC) ordinal
    FROM matched t
    ORDER BY ordinal LIMIT p_limit OFFSET (SELECT (actual_page-1)*p_limit FROM paging)
  ), statistics AS (
    SELECT count(*) FILTER (WHERE deleted_at IS NULL AND status='nouveau') fresh,
      count(*) FILTER (WHERE deleted_at IS NULL AND status NOT IN ('terminé','annulé')) opened,
      count(*) FILTER (WHERE deleted_at IS NULL AND status NOT IN ('terminé','annulé') AND follow_up_at<=now()) due,
      count(*) FILTER (WHERE deleted_at IS NULL AND status='terminé') completed,
      count(*) FILTER (WHERE deleted_at IS NOT NULL) trash FROM public.tickets
  )
  SELECT jsonb_build_object(
    'tickets',coalesce((SELECT jsonb_agg(to_jsonb(p)-'ordinal' ORDER BY ordinal) FROM page_rows p),'[]'::jsonb),
    'count',paging.n,'page',paging.actual_page,'limit',p_limit,'hasMore',paging.actual_page::bigint*p_limit<paging.n,
    'stats',jsonb_build_object('new',s.fresh,'open',s.opened,'followUp',s.due,'completed',s.completed,'trash',s.trash)
  ) INTO result FROM paging CROSS JOIN statistics s;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_tickets(text,text,text,boolean,text,text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_tickets(text,text,text,boolean,text,text,integer,integer) TO service_role;
COMMIT;
