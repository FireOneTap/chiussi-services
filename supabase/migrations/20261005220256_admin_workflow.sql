BEGIN;

ALTER TABLE public.tickets
  ADD COLUMN internal_notes text NOT NULL DEFAULT '',
  ADD COLUMN follow_up_at timestamptz,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT tickets_internal_notes_length CHECK (char_length(internal_notes) <= 5000);

CREATE INDEX tickets_follow_up_at_idx ON public.tickets(follow_up_at)
  WHERE follow_up_at IS NOT NULL AND status NOT IN ('terminé','annulé');

CREATE FUNCTION public.admin_touch_ticket()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_touch_ticket() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_touch_ticket() TO service_role;
CREATE TRIGGER tickets_touch_updated_at BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.admin_touch_ticket();

-- Only the protected server API calls these invoker functions as service_role.
-- Lock the ticket before its appointments in every workflow to serialize updates.
CREATE OR REPLACE FUNCTION public.admin_schedule_ticket(p_ticket_id uuid,p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE ticket public.tickets; appointment_id uuid;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>p_start+interval '24 hours' THEN
    RAISE EXCEPTION 'Invalid appointment dates' USING ERRCODE='22023';
  END IF;
  SELECT * INTO ticket FROM public.tickets WHERE id=p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found' USING ERRCODE='P0002'; END IF;
  IF ticket.status IN ('terminé','annulé') THEN
    RAISE EXCEPTION 'Reopen ticket before scheduling' USING ERRCODE='P0001';
  END IF;
  SELECT id INTO appointment_id FROM public.appointments
    WHERE ticket_id=p_ticket_id AND start_time=p_start AND end_time=p_end AND status='prevu' LIMIT 1;
  IF appointment_id IS NOT NULL THEN RETURN jsonb_build_object('id',appointment_id); END IF;
  INSERT INTO public.appointments(title,start_time,end_time,description,city,status,ticket_id,phone,email,service_type)
  VALUES(ticket.full_name,p_start,p_end,ticket.description,ticket.city,'prevu',ticket.id,ticket.phone,ticket.email,ticket.service_type)
  RETURNING id INTO appointment_id;
  UPDATE public.tickets SET status='planifié' WHERE id=p_ticket_id;
  RETURN jsonb_build_object('id',appointment_id);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_schedule_ticket(uuid,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_schedule_ticket(uuid,timestamptz,timestamptz) TO service_role;

CREATE FUNCTION public.admin_update_appointment(p_id uuid,p_status text DEFAULT NULL,p_start timestamptz DEFAULT NULL,
  p_end timestamptz DEFAULT NULL,p_description text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE linked_ticket uuid; appointment public.appointments;
BEGIN
  IF p_status IS NOT NULL AND p_status NOT IN ('prevu','termine') THEN
    RAISE EXCEPTION 'Invalid appointment status' USING ERRCODE='22023';
  END IF;
  IF (p_start IS NOT NULL OR p_end IS NOT NULL) AND
    (p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>p_start+interval '24 hours') THEN
    RAISE EXCEPTION 'Invalid appointment dates' USING ERRCODE='22023';
  END IF;
  IF p_description IS NOT NULL AND (char_length(btrim(p_description))<1 OR char_length(p_description)>2000) THEN
    RAISE EXCEPTION 'Invalid description' USING ERRCODE='22023';
  END IF;
  SELECT ticket_id INTO linked_ticket FROM public.appointments WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE='P0002'; END IF;
  IF linked_ticket IS NOT NULL THEN PERFORM id FROM public.tickets WHERE id=linked_ticket FOR UPDATE; END IF;
  SELECT * INTO appointment FROM public.appointments WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE='P0002'; END IF;
  IF p_status IS NOT NULL THEN
    UPDATE public.appointments SET status=p_status WHERE id=p_id;
    IF linked_ticket IS NOT NULL THEN
      IF p_status='termine' AND NOT EXISTS (SELECT 1 FROM public.appointments WHERE ticket_id=linked_ticket AND status='prevu') THEN
        UPDATE public.tickets SET status='terminé' WHERE id=linked_ticket AND status IS DISTINCT FROM 'annulé';
      ELSIF p_status='prevu' THEN
        UPDATE public.tickets SET status='planifié' WHERE id=linked_ticket AND status IS DISTINCT FROM 'annulé';
      END IF;
    END IF;
  END IF;
  IF p_start IS NOT NULL THEN UPDATE public.appointments SET start_time=p_start,end_time=p_end WHERE id=p_id; END IF;
  IF p_description IS NOT NULL THEN
    IF linked_ticket IS NULL THEN
      UPDATE public.appointments SET description=p_description WHERE id=p_id;
    ELSE
      UPDATE public.tickets SET description=p_description WHERE id=linked_ticket;
    END IF;
  END IF;
  RETURN jsonb_build_object('id',p_id,'ticket_id',linked_ticket);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_update_appointment(uuid,text,timestamptz,timestamptz,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_appointment(uuid,text,timestamptz,timestamptz,text) TO service_role;

CREATE FUNCTION public.admin_delete_appointment(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE linked_ticket uuid;
BEGIN
  SELECT ticket_id INTO linked_ticket FROM public.appointments WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE='P0002'; END IF;
  IF linked_ticket IS NOT NULL THEN PERFORM id FROM public.tickets WHERE id=linked_ticket FOR UPDATE; END IF;
  DELETE FROM public.appointments WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE='P0002'; END IF;
  IF linked_ticket IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.appointments WHERE ticket_id=linked_ticket) THEN
      UPDATE public.tickets SET status='nouveau' WHERE id=linked_ticket AND status NOT IN ('terminé','annulé');
    ELSIF NOT EXISTS (SELECT 1 FROM public.appointments WHERE ticket_id=linked_ticket AND status='prevu') THEN
      UPDATE public.tickets SET status='terminé' WHERE id=linked_ticket AND status NOT IN ('terminé','annulé');
    END IF;
  END IF;
  RETURN jsonb_build_object('id',p_id,'ticket_id',linked_ticket);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_delete_appointment(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_appointment(uuid) TO service_role;

COMMIT;
