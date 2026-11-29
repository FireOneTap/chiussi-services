-- The protected API calls this as service_role after checking the administrator.
CREATE FUNCTION public.admin_schedule_ticket(p_ticket_id uuid,p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE ticket public.tickets; appointment_id uuid;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>p_start+interval '24 hours' THEN
    RAISE EXCEPTION 'Invalid appointment dates' USING ERRCODE='22023';
  END IF;
  SELECT * INTO ticket FROM public.tickets WHERE id=p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO public.appointments(title,start_time,end_time,description,city,status,ticket_id,phone,email,service_type)
  VALUES(ticket.full_name,p_start,p_end,ticket.description,ticket.city,'prevu',ticket.id,ticket.phone,ticket.email,ticket.service_type)
  RETURNING id INTO appointment_id;
  UPDATE public.tickets SET status='planifié' WHERE id=p_ticket_id;
  RETURN jsonb_build_object('id',appointment_id);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_schedule_ticket(uuid,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_schedule_ticket(uuid,timestamptz,timestamptz) TO service_role;
