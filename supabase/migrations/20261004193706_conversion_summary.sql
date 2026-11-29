CREATE FUNCTION public.conversion_summary(p_since date)
RETURNS TABLE(event text,total bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
SELECT c.event,sum(c.total)::bigint FROM public.conversion_counts c
WHERE c.day>=GREATEST(p_since,CURRENT_DATE-180) GROUP BY c.event;
$$;
REVOKE ALL ON FUNCTION public.conversion_summary(date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.conversion_summary(date) TO service_role;
