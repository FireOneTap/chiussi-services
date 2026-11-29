-- Synthetic fixtures only. Run after admin_ticket_lifecycle; everything rolls back.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE t uuid; unrelated uuid; a uuid; version timestamptz; result jsonb; before_history bigint;
BEGIN
  INSERT INTO public.tickets(full_name,email,phone,city,description,service_type)
    VALUES('Lifecycle validation','','0600000000','La Garde-Freinet','Synthetic lifecycle verification','Particulier')
    RETURNING id,updated_at INTO t,version;
  INSERT INTO public.tickets(full_name,email,phone,city,description,service_type)
    VALUES('Unrelated validation','synthetic@example.invalid','','Cogolin','Synthetic unrelated request','Particulier') RETURNING id INTO unrelated;
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='created'), 'Only new inserts should get creation history';
  result := public.admin_mutate_ticket(t,jsonb_build_object('full_name','Updated test name','email','test@example.invalid',
    'phone','','internal_notes','Private test notes','follow_up_at','2030-01-01T09:00:00Z'),'edit',version);
  ASSERT result->>'email'='test@example.invalid' AND result->>'phone'='', 'Contact switch must be atomic';
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='contact_updated'), 'Contact edit history required';
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='notes_updated'), 'Notes edit history required';
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='follow_up_changed'), 'Follow-up edit history required';
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{"status":"contacté"}','edit',version);
    RAISE EXCEPTION 'Stale version was accepted';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{"email":""}','edit',version);
    RAISE EXCEPTION 'Lost the last contact';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{"deleted_at":null}','edit',version);
    RAISE EXCEPTION 'Accepted an uneditable field';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  SELECT count(*) INTO before_history FROM public.ticket_history WHERE ticket_id=t;
  PERFORM public.admin_mutate_ticket(t,'{"internal_notes":"Private test notes"}','edit',version);
  ASSERT (SELECT count(*)=before_history FROM public.ticket_history WHERE ticket_id=t), 'No-op changes must not invent events';
  a := (public.admin_schedule_ticket(t,'2030-01-01T10:00:00Z','2030-01-01T11:00:00Z')->>'id')::uuid;
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  PERFORM public.admin_mutate_ticket(t,'{"city":"Grimaud","description":"Revised synthetic description"}','edit',version);
  ASSERT (SELECT city='Grimaud' AND description='Revised synthetic description' FROM public.appointments WHERE id=a), 'Appointment snapshots must follow edited contacts';
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='appointment_created'), 'Scheduling should be visible in history';
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{}','delete',version);
    RAISE EXCEPTION 'Deleted an active ticket';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Deleted an active ticket' THEN RAISE; END IF;
  END;
  PERFORM public.admin_mutate_ticket(t,'{}','trash',version);
  ASSERT (SELECT deleted_at IS NOT NULL AND status='planifié' AND internal_notes='Private test notes' FROM public.tickets WHERE id=t), 'Trash must preserve notes and state';
  ASSERT EXISTS(SELECT 1 FROM public.appointments WHERE id=a), 'Trash must preserve appointments';
  ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.admin_list_appointments('2030-01-01','2030-01-02')->'appointments') e WHERE e->>'id'=a::text), 'Trash appointments must leave the calendar';
  BEGIN
    PERFORM public.admin_schedule_ticket(t,'2030-01-02T10:00:00Z','2030-01-02T11:00:00Z');
    RAISE EXCEPTION 'Scheduled a trashed ticket';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Scheduled a trashed ticket' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_update_appointment(a,p_status=>'termine');
    RAISE EXCEPTION 'Updated a trashed appointment';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Updated a trashed appointment' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_delete_appointment(a);
    RAISE EXCEPTION 'Deleted a trashed appointment';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Deleted a trashed appointment' THEN RAISE; END IF;
  END;
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{"status":"nouveau"}','edit',version);
    RAISE EXCEPTION 'Edited a trashed ticket';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Edited a trashed ticket' THEN RAISE; END IF;
  END;
  PERFORM public.admin_mutate_ticket(t,'{}','restore',version);
  ASSERT (SELECT deleted_at IS NULL AND status='planifié' FROM public.tickets WHERE id=t), 'Restore must recover the previous status';
  ASSERT EXISTS(SELECT 1 FROM jsonb_array_elements(public.admin_list_appointments('2030-01-01','2030-01-02')->'appointments') e WHERE e->>'id'=a::text), 'Restore must recover calendar appointments';
  ASSERT (SELECT count(*)=1 FROM public.ticket_history WHERE ticket_id=t AND action='restored'), 'Restore must be recorded';
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  PERFORM public.admin_update_appointment(a,p_status=>'termine');
  BEGIN
    PERFORM public.admin_mutate_ticket(t,'{}','trash',version);
    RAISE EXCEPTION 'Appointment changes did not invalidate ticket version';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  PERFORM public.admin_mutate_ticket(t,'{}','trash',version);
  SELECT updated_at INTO version FROM public.tickets WHERE id=t;
  PERFORM public.admin_mutate_ticket(t,'{}','delete',version);
  ASSERT NOT EXISTS(SELECT 1 FROM public.tickets WHERE id=t), 'Permanent deletion removes the selected ticket';
  ASSERT NOT EXISTS(SELECT 1 FROM public.appointments WHERE ticket_id=t), 'Permanent deletion cascades to its appointments';
  ASSERT NOT EXISTS(SELECT 1 FROM public.ticket_history WHERE ticket_id=t), 'Permanent deletion cascades to its private history';
  ASSERT EXISTS(SELECT 1 FROM public.tickets WHERE id=unrelated), 'Unrelated tickets must remain untouched';
END;
$$;
RESET ROLE;
DO $$
DECLARE privilege text; role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    FOREACH privilege IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE'] LOOP
      ASSERT NOT has_table_privilege(role_name,'public.ticket_history',privilege), 'History must remain private';
    END LOOP;
    ASSERT NOT has_function_privilege(role_name,'public.admin_mutate_ticket(uuid,jsonb,text,timestamptz,uuid)','EXECUTE');
    ASSERT NOT has_function_privilege(role_name,'public.admin_list_appointments(timestamptz,timestamptz)','EXECUTE');
    ASSERT NOT has_function_privilege(role_name,'public.admin_log_ticket_changes()','EXECUTE');
    ASSERT NOT has_function_privilege(role_name,'public.admin_log_appointment_changes()','EXECUTE');
  END LOOP;
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid='public.ticket_history'::regclass);
  ASSERT (SELECT count(*)=1 FROM pg_indexes WHERE schemaname='public' AND tablename='tickets' AND indexdef LIKE '%(idempotency_key)%'), 'Only one idempotency index is necessary';
END;
$$;
ROLLBACK;
