CREATE UNIQUE INDEX IF NOT EXISTS tickets_idempotency_key_unique ON public.tickets (idempotency_key);
