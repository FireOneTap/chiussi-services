-- Aggregated conversion counts and shared abuse prevention. No visitor identifiers in analytics.
CREATE TABLE public.conversion_counts (
  day date NOT NULL DEFAULT CURRENT_DATE,
  event text NOT NULL CHECK (event IN ('call_click','quote_click','email_click','form_start','form_submit_success','form_submit_error')),
  placement text NOT NULL,
  page text NOT NULL,
  total bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day,event,placement,page)
);
CREATE TABLE public.request_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX request_limits_expiry ON public.request_limits(expires_at);
ALTER TABLE public.conversion_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.conversion_counts,public.request_limits FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.conversion_counts,public.request_limits TO service_role;

CREATE FUNCTION public.record_conversion(p_event text,p_placement text,p_page text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF length(p_placement)>40 OR length(p_page)>100 THEN RAISE EXCEPTION 'Invalid dimensions'; END IF;
  INSERT INTO public.conversion_counts(day,event,placement,page,total)
  VALUES(CURRENT_DATE,p_event,p_placement,p_page,1)
  ON CONFLICT(day,event,placement,page) DO UPDATE SET total=public.conversion_counts.total+1;
  DELETE FROM public.conversion_counts WHERE day<CURRENT_DATE-180;
END;
$$;
REVOKE ALL ON FUNCTION public.record_conversion(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_conversion(text,text,text) TO service_role;

CREATE FUNCTION public.consume_request_limit(p_key text,p_limit integer,p_window_seconds integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE entry public.request_limits;
BEGIN
  IF p_limit<1 OR p_limit>1000 OR p_window_seconds<1 OR p_window_seconds>86400 OR length(p_key)>150 THEN RAISE EXCEPTION 'Invalid limit'; END IF;
  INSERT INTO public.request_limits AS existing(key,hits,expires_at)
  VALUES(p_key,1,now()+make_interval(secs=>p_window_seconds))
  ON CONFLICT(key) DO UPDATE SET
    hits=CASE WHEN existing.expires_at<=now() THEN 1 ELSE LEAST(existing.hits+1,p_limit+1) END,
    expires_at=CASE WHEN existing.expires_at<=now() THEN now()+make_interval(secs=>p_window_seconds) ELSE existing.expires_at END
  RETURNING * INTO entry;
  DELETE FROM public.request_limits WHERE expires_at<now()-interval '1 hour';
  RETURN jsonb_build_object('success',entry.hits<=p_limit,'remaining',GREATEST(0,p_limit-entry.hits),'resetTime',floor(extract(epoch FROM entry.expires_at)*1000));
END;
$$;
REVOKE ALL ON FUNCTION public.consume_request_limit(text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_request_limit(text,integer,integer) TO service_role;
