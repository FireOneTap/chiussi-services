-- Run after applying admin_workflow. The transaction always rolls back synthetic data.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE t uuid; a uuid; b uuid; old_version timestamptz; result jsonb;
BEGIN
  INSERT INTO public.tickets(full_name,email,phone,city,description,service_type,internal_notes)
  VALUES('Workflow validation','','0662043891','La Garde-Freinet','Synthetic workflow verification','Particulier','Notes à conserver')
  RETURNING id,updated_at INTO t,old_version;
  result := public.admin_schedule_ticket(t,'2030-01-01T10:00:00Z','2030-01-01T11:00:00Z');
  a := (result->>'id')::uuid;
  ASSERT (SELECT status='planifié' AND updated_at<>old_version FROM public.tickets WHERE id=t), 'Scheduling must update ticket version and status';
  ASSERT public.admin_schedule_ticket(t,'2030-01-01T10:00:00Z','2030-01-01T11:00:00Z')->>'id'=a::text, 'An identical schedule retry must not duplicate an appointment';
  b := (public.admin_schedule_ticket(t,'2030-01-02T10:00:00Z','2030-01-02T11:00:00Z')->>'id')::uuid;
  PERFORM public.admin_update_appointment(a,p_status=>'termine');
  ASSERT (SELECT status='planifié' FROM public.tickets WHERE id=t), 'One planned appointment keeps the ticket open';
  PERFORM public.admin_update_appointment(b,p_status=>'termine');
  ASSERT (SELECT status='terminé' FROM public.tickets WHERE id=t), 'Last completed appointment completes the ticket';
  PERFORM public.admin_update_appointment(b,p_status=>'prevu');
  ASSERT (SELECT status='planifié' FROM public.tickets WHERE id=t), 'Reopening appointment reopens ticket';
  PERFORM public.admin_update_appointment(b,p_description=>'Description client corrigée');
  ASSERT (SELECT description='Description client corrigée' AND internal_notes='Notes à conserver' FROM public.tickets WHERE id=t), 'Description and private notes must remain distinct';
  PERFORM public.admin_delete_appointment(a);
  PERFORM public.admin_delete_appointment(b);
  ASSERT (SELECT status='nouveau' FROM public.tickets WHERE id=t), 'Deleting last pending appointment puts request back in inbox';
  a := (public.admin_schedule_ticket(t,'2030-01-03T10:00:00Z','2030-01-03T11:00:00Z')->>'id')::uuid;
  UPDATE public.tickets SET status='annulé' WHERE id=t;
  PERFORM public.admin_update_appointment(a,p_status=>'termine');
  ASSERT (SELECT status='annulé' FROM public.tickets WHERE id=t), 'Appointment completion must not overwrite explicit cancellation';
  PERFORM public.admin_delete_appointment(a);
  ASSERT (SELECT status='annulé' AND internal_notes='Notes à conserver' FROM public.tickets WHERE id=t), 'Deletion must preserve closed status and notes';
END;
$$;
RESET ROLE;
DO $$
BEGIN
  ASSERT NOT has_function_privilege('anon','public.admin_update_appointment(uuid,text,timestamptz,timestamptz,text)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.admin_update_appointment(uuid,text,timestamptz,timestamptz,text)','EXECUTE');
  ASSERT NOT has_function_privilege('anon','public.admin_delete_appointment(uuid)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.admin_delete_appointment(uuid)','EXECUTE');
  ASSERT NOT has_table_privilege('anon','public.tickets','SELECT');
  ASSERT NOT has_table_privilege('authenticated','public.tickets','SELECT');
END;
$$;
ROLLBACK;
