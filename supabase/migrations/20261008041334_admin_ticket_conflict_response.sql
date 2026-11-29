BEGIN;
-- A stale application version is an HTTP conflict, not a retryable transaction failure.
CREATE OR REPLACE FUNCTION public.admin_mutate_ticket(p_id uuid,p_changes jsonb,p_action text,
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
    RAISE EXCEPTION 'Ticket version changed' USING ERRCODE='PT409';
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

COMMIT;
