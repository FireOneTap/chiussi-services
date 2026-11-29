-- Synthetic data only. All changes are rolled back.
BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE prefix text := gen_random_uuid()::text; ids uuid[]; result jsonb; next_page jsonb; initial_stats jsonb;
BEGIN
  initial_stats := public.admin_list_tickets()->'stats';
  WITH inserted AS (
    INSERT INTO public.tickets(full_name,email,phone,city,description,service_type,status,created_at)
    SELECT 'Élodie '||prefix||' '||i,'','0600000000','Sainte-Maxime','Synthetic test only.','Particulier','nouveau',now()-i*interval '1 second'
    FROM generate_series(1,52) i RETURNING id
  ) SELECT array_agg(id) INTO ids FROM inserted;
  UPDATE public.tickets SET deleted_at=now() WHERE id=ANY(ids[1:5]);
  UPDATE public.tickets SET status='terminé',follow_up_at=now()-interval '1 day' WHERE id=ids[6];
  UPDATE public.tickets SET follow_up_at=now()-interval '1 day' WHERE id=ids[7];
  UPDATE public.tickets SET status='contacté',follow_up_at=now()+interval '1 day' WHERE id=ids[8];
  result := public.admin_list_tickets(p_query=>prefix,p_page=>1,p_limit=>25);
  next_page := public.admin_list_tickets(p_query=>prefix,p_page=>2,p_limit=>25);
  ASSERT (result->>'count')::int=47 AND jsonb_array_length(result->'tickets')=25 AND (result->>'hasMore')::boolean;
  ASSERT jsonb_array_length(next_page->'tickets')=22 AND NOT (next_page->>'hasMore')::boolean;
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(result->'tickets') a JOIN jsonb_array_elements(next_page->'tickets') b ON a->>'id'=b->>'id'), 'Pages must not repeat tickets';
  ASSERT (public.admin_list_tickets(p_query=>'elodie '||prefix)->>'count')::int=47, 'Accent-insensitive literal search';
  ASSERT (public.admin_list_tickets(p_query=>prefix,p_view=>'trash')->>'count')::int=5, 'Trash isolated';
  ASSERT (public.admin_list_tickets(p_query=>prefix,p_follow_up=>true)->>'count')::int=1, 'Closed and trashed requests excluded from reminders';
  ASSERT (public.admin_list_tickets(p_query=>prefix,p_status=>'active')->>'count')::int=46;
  ASSERT (public.admin_list_tickets(p_query=>prefix,p_service=>'Professionnel')->>'count')::int=0;
  ASSERT (public.admin_list_tickets(p_query=>prefix,p_page=>999)->>'page')::int=2, 'Page adjusted after deletion/filter change';
  ASSERT (result->'stats'->>'trash')::int >= (initial_stats->>'trash')::int+5;
  UPDATE public.tickets SET full_name='Unique%_ '||prefix,phone='06 00.00-00(01)' WHERE id=ids[9];
  ASSERT (public.admin_list_tickets(p_query=>'unique%_ '||prefix)->>'count')::int=1, 'SQL wildcard characters are literal';
  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(public.admin_list_tickets(p_query=>'06 00 00 00 01')->'tickets') t WHERE t->>'id'=ids[9]::text), 'Phone separators ignored';
  ASSERT NOT ((result->'tickets'->0) ? 'idempotency_key'), 'Internal intake key is excluded';
END;
$$;
RESET ROLE;
DO $$ BEGIN
  ASSERT NOT has_function_privilege('anon','public.admin_list_tickets(text,text,text,boolean,text,text,integer,integer)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.admin_list_tickets(text,text,text,boolean,text,text,integer,integer)','EXECUTE');
END $$;
ROLLBACK;
