BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

ALTER TABLE public.tickets ADD COLUMN deleted_at timestamptz;
ALTER TABLE public.tickets
  ADD CONSTRAINT tickets_status_valid CHECK (status IS NOT NULL AND status IN ('nouveau','contacté','planifié','en cours','terminé','annulé')),
  ADD CONSTRAINT tickets_contact_required CHECK (char_length(btrim(email))>0 OR char_length(btrim(phone))>0),
  ADD CONSTRAINT tickets_service_valid CHECK (service_type IN ('Particulier','Professionnel','Administratif'));
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_dates_valid CHECK (end_time>start_time AND end_time<=start_time+interval '24 hours'),
  ADD CONSTRAINT appointments_status_valid CHECK (status IS NOT NULL AND status IN ('prevu','termine'));

-- Keep the original UNIQUE constraint and remove only its two redundant indexes.
-- Verified against pg_constraint/pg_indexes before preparing this migration.
DROP INDEX public.idx_tickets_idempotency;
DROP INDEX public.tickets_idempotency_key_unique;
DROP INDEX public.tickets_follow_up_at_idx;
CREATE INDEX tickets_follow_up_at_idx ON public.tickets(follow_up_at)
  WHERE deleted_at IS NULL AND follow_up_at IS NOT NULL AND status NOT IN ('terminé','annulé');
CREATE INDEX appointments_start_time_idx ON public.appointments(start_time);

CREATE TABLE public.ticket_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('created','status_changed','contact_updated','description_updated','notes_updated',
    'follow_up_changed','trashed','restored','appointment_created','appointment_updated','appointment_deleted')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ticket_history_ticket_created_idx ON public.ticket_history(ticket_id,created_at DESC,id DESC);
CREATE INDEX ticket_history_actor_idx ON public.ticket_history(actor_id) WHERE actor_id IS NOT NULL;
ALTER TABLE public.ticket_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ticket_history FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.ticket_history TO service_role;
COMMENT ON TABLE public.ticket_history IS 'Private action log: never copies customer details, descriptions, notes, or auth emails.';

CREATE FUNCTION public.admin_log_ticket_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor uuid := nullif(current_setting('chiussi.actor_id',true),'')::uuid; actions text[] := '{}'; item text;
BEGIN
  IF TG_OP='INSERT' THEN actions := ARRAY['created'];
  ELSE
    IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      actions := array_append(actions,CASE WHEN NEW.deleted_at IS NULL THEN 'restored' ELSE 'trashed' END);
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN actions := array_append(actions,'status_changed'); END IF;
    IF ROW(NEW.full_name,NEW.email,NEW.phone,NEW.city,NEW.service_type) IS DISTINCT FROM ROW(OLD.full_name,OLD.email,OLD.phone,OLD.city,OLD.service_type) THEN
      actions := array_append(actions,'contact_updated');
    END IF;
    IF NEW.description IS DISTINCT FROM OLD.description THEN actions := array_append(actions,'description_updated'); END IF;
    IF NEW.internal_notes IS DISTINCT FROM OLD.internal_notes THEN actions := array_append(actions,'notes_updated'); END IF;
    IF NEW.follow_up_at IS DISTINCT FROM OLD.follow_up_at THEN actions := array_append(actions,'follow_up_changed'); END IF;
  END IF;
  FOREACH item IN ARRAY actions LOOP
    INSERT INTO public.ticket_history(ticket_id,actor_id,action) VALUES(NEW.id,actor,item);
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_log_ticket_changes() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_log_ticket_changes() TO service_role;
CREATE TRIGGER tickets_log_changes AFTER INSERT OR UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.admin_log_ticket_changes();

CREATE FUNCTION public.admin_log_appointment_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE linked_ticket uuid; item text; actor uuid := nullif(current_setting('chiussi.actor_id',true),'')::uuid;
BEGIN
  IF TG_OP='DELETE' THEN linked_ticket := OLD.ticket_id; item := 'appointment_deleted';
  ELSIF TG_OP='INSERT' THEN linked_ticket := NEW.ticket_id; item := 'appointment_created';
  ELSE
    linked_ticket := NEW.ticket_id; item := 'appointment_updated';
    IF ROW(NEW.start_time,NEW.end_time,NEW.status) IS NOT DISTINCT FROM ROW(OLD.start_time,OLD.end_time,OLD.status) THEN RETURN NEW; END IF;
  END IF;
  -- Parent is already absent during ON DELETE CASCADE: do not recreate an audit row.
  IF linked_ticket IS NOT NULL AND EXISTS(SELECT 1 FROM public.tickets WHERE id=linked_ticket) THEN
    INSERT INTO public.ticket_history(ticket_id,actor_id,action) VALUES(linked_ticket,actor,item);
    UPDATE public.tickets SET updated_at=clock_timestamp() WHERE id=linked_ticket;
  END IF;
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_log_appointment_changes() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_log_appointment_changes() TO service_role;
CREATE TRIGGER appointments_log_changes AFTER INSERT OR UPDATE OR DELETE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.admin_log_appointment_changes();

CREATE FUNCTION public.admin_mutate_ticket(p_id uuid,p_changes jsonb,p_action text,
  p_expected_updated_at timestamptz DEFAULT NULL,p_actor_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE ticket public.tickets; changed public.tickets;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('edit','trash','restore','delete') OR p_changes IS NULL OR jsonb_typeof(p_changes)<>'object' THEN
    RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023';
  END IF;
  IF p_action<>'edit' AND (p_expected_updated_at IS NULL OR p_changes<>'{}'::jsonb) THEN
    RAISE EXCEPTION 'Version required' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('chiussi.actor_id',coalesce(p_actor_id::text,''),true);
  SELECT * INTO ticket FROM public.tickets WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found' USING ERRCODE='P0002'; END IF;
  IF p_expected_updated_at IS NOT NULL AND p_expected_updated_at<>ticket.updated_at THEN
    RAISE EXCEPTION 'Ticket version changed' USING ERRCODE='40001';
  END IF;
  IF p_action='trash' THEN
    IF ticket.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Already trashed' USING ERRCODE='P0001'; END IF;
    UPDATE public.tickets SET deleted_at=clock_timestamp() WHERE id=p_id RETURNING * INTO ticket;
  ELSIF p_action='restore' THEN
    IF ticket.deleted_at IS NULL THEN RAISE EXCEPTION 'Not trashed' USING ERRCODE='P0001'; END IF;
    UPDATE public.tickets SET deleted_at=NULL WHERE id=p_id RETURNING * INTO ticket;
  ELSIF p_action='delete' THEN
    IF ticket.deleted_at IS NULL THEN RAISE EXCEPTION 'Trash before deleting' USING ERRCODE='P0001'; END IF;
    DELETE FROM public.tickets WHERE id=p_id;
    RETURN jsonb_build_object('id',p_id);
  ELSE
    IF ticket.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Restore before editing' USING ERRCODE='P0001'; END IF;
    IF p_changes='{}'::jsonb OR (p_changes-ARRAY['full_name','email','phone','city','service_type','description','status','internal_notes','follow_up_at'])<>'{}'::jsonb THEN
      RAISE EXCEPTION 'Invalid fields' USING ERRCODE='22023';
    END IF;
    changed := jsonb_populate_record(ticket,p_changes);
    IF changed.full_name IS NULL OR char_length(btrim(changed.full_name)) NOT BETWEEN 2 AND 100
      OR changed.city IS NULL OR char_length(btrim(changed.city)) NOT BETWEEN 2 AND 100
      OR changed.email IS NULL OR char_length(changed.email)>254 OR changed.phone IS NULL OR char_length(changed.phone)>30
      OR (btrim(changed.email)='' AND btrim(changed.phone)='')
      OR changed.description IS NULL OR char_length(btrim(changed.description)) NOT BETWEEN 1 AND 2000
      OR changed.internal_notes IS NULL OR char_length(changed.internal_notes)>5000
      OR changed.status IS NULL OR changed.status NOT IN ('nouveau','contacté','planifié','en cours','terminé','annulé')
      OR changed.service_type IS NULL OR changed.service_type NOT IN ('Particulier','Professionnel','Administratif') THEN
      RAISE EXCEPTION 'Invalid ticket information' USING ERRCODE='22023';
    END IF;
    UPDATE public.tickets SET full_name=changed.full_name,email=changed.email,phone=changed.phone,city=changed.city,
      service_type=changed.service_type,description=changed.description,status=changed.status,
      internal_notes=changed.internal_notes,follow_up_at=changed.follow_up_at
      WHERE id=p_id RETURNING * INTO ticket;
    -- Keep appointment snapshots consistent with their canonical ticket.
    UPDATE public.appointments SET title=ticket.full_name,email=ticket.email,phone=ticket.phone,city=ticket.city,
      service_type=ticket.service_type,description=ticket.description WHERE ticket_id=p_id
      AND ROW(title,email,phone,city,service_type,description) IS DISTINCT FROM
        ROW(ticket.full_name,ticket.email,ticket.phone,ticket.city,ticket.service_type,ticket.description);
  END IF;
  RETURN to_jsonb(ticket);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_mutate_ticket(uuid,jsonb,text,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mutate_ticket(uuid,jsonb,text,timestamptz,uuid) TO service_role;

CREATE FUNCTION public.admin_list_appointments(p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>p_start+interval '366 days' THEN
    RAISE EXCEPTION 'Invalid calendar period' USING ERRCODE='22023';
  END IF;
  WITH matched AS MATERIALIZED (
    SELECT a.id,a.title,a.start_time,a.end_time,a.description,a.city,a.status,a.ticket_id,a.phone,a.email,a.service_type,
      CASE WHEN t.id IS NULL THEN NULL ELSE jsonb_build_object('full_name',t.full_name,'description',t.description,
        'city',t.city,'phone',t.phone,'email',t.email,'service_type',t.service_type) END tickets
    FROM public.appointments a LEFT JOIN public.tickets t ON t.id=a.ticket_id
    WHERE a.start_time<p_end AND a.end_time>p_start AND (a.ticket_id IS NULL OR t.deleted_at IS NULL)
  ), page_rows AS (SELECT * FROM matched ORDER BY start_time,id LIMIT 1000)
  SELECT jsonb_build_object('appointments',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.start_time,a.id) FROM page_rows a),'[]'::jsonb),
    'count',(SELECT count(*) FROM matched),'truncated',(SELECT count(*)>1000 FROM matched)) INTO result;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_appointments(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_appointments(timestamptz,timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_schedule_ticket(p_ticket_id uuid,p_start timestamptz,p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE ticket public.tickets; appointment_id uuid;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>p_start+interval '24 hours' THEN
    RAISE EXCEPTION 'Invalid appointment dates' USING ERRCODE='22023';
  END IF;
  SELECT * INTO ticket FROM public.tickets WHERE id=p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found' USING ERRCODE='P0002'; END IF;
  IF ticket.deleted_at IS NOT NULL OR ticket.status IN ('terminé','annulé') THEN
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

CREATE OR REPLACE FUNCTION public.admin_update_appointment(p_id uuid,p_status text DEFAULT NULL,p_start timestamptz DEFAULT NULL,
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
  IF linked_ticket IS NOT NULL THEN
    PERFORM id FROM public.tickets WHERE id=linked_ticket FOR UPDATE;
    IF EXISTS(SELECT 1 FROM public.tickets WHERE id=linked_ticket AND deleted_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Restore ticket before modifying appointments' USING ERRCODE='P0001';
    END IF;
  END IF;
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

CREATE OR REPLACE FUNCTION public.admin_delete_appointment(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE linked_ticket uuid;
BEGIN
  SELECT ticket_id INTO linked_ticket FROM public.appointments WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found' USING ERRCODE='P0002'; END IF;
  IF linked_ticket IS NOT NULL THEN
    PERFORM id FROM public.tickets WHERE id=linked_ticket FOR UPDATE;
    IF EXISTS(SELECT 1 FROM public.tickets WHERE id=linked_ticket AND deleted_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Restore ticket before modifying appointments' USING ERRCODE='P0001';
    END IF;
  END IF;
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

