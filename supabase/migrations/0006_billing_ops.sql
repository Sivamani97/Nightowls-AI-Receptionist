-- 0006_billing_ops.sql
-- Usage logs, configurable provider rate card, append-only audit logs, and webhook events.

CREATE TABLE IF NOT EXISTS public.usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  call_id uuid,
  category text NOT NULL CHECK (category IN ('agent_minutes', 'telephony', 'call_forwarding', 'whatsapp', 'number_rental', 'other')),
  quantity numeric(14, 4) NOT NULL CHECK (quantity >= 0),
  unit text NOT NULL,
  unit_cost numeric(14, 6) NOT NULL CHECK (unit_cost >= 0),
  currency text NOT NULL DEFAULT 'INR',
  provider text,
  billing_period date NOT NULL,
  source_event text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT usage_logs_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS usage_logs_business_id_idx ON public.usage_logs (business_id);
CREATE INDEX IF NOT EXISTS usage_logs_period_idx ON public.usage_logs (business_id, billing_period);

DROP TRIGGER IF EXISTS trg_usage_logs_updated_at ON public.usage_logs;
CREATE TRIGGER trg_usage_logs_updated_at
  BEFORE UPDATE ON public.usage_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.provider_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  category text NOT NULL CHECK (category IN ('agent_minutes', 'telephony', 'call_forwarding', 'whatsapp', 'number_rental', 'other')),
  unit text NOT NULL,
  unit_cost numeric(14, 6) NOT NULL CHECK (unit_cost >= 0),
  currency text NOT NULL DEFAULT 'INR',
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS provider_costs_lookup_idx ON public.provider_costs (provider, category, effective_from);

DROP TRIGGER IF EXISTS trg_provider_costs_updated_at ON public.provider_costs;
CREATE TRIGGER trg_provider_costs_updated_at
  BEFORE UPDATE ON public.provider_costs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  business_id uuid REFERENCES public.businesses(id) ON DELETE RESTRICT,
  before jsonb,
  after jsonb,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_business_id_idx ON public.audit_logs (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON public.audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  idempotency_key text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processing', 'processed', 'failed')),
  attempts int NOT NULL DEFAULT 0,
  error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, idempotency_key)
);

CREATE INDEX IF NOT EXISTS webhook_events_received_at_idx ON public.webhook_events (received_at DESC);

DROP TRIGGER IF EXISTS trg_webhook_events_updated_at ON public.webhook_events;
CREATE TRIGGER trg_webhook_events_updated_at
  BEFORE UPDATE ON public.webhook_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
