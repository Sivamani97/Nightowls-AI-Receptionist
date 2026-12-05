-- 0004_voice_ops.sql
-- Voice operations tables: calls, transcripts, leads, transfer logs, call events.

CREATE TABLE IF NOT EXISTS public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  agent_id uuid NOT NULL,
  deployment_id uuid,
  phone_number_id uuid,
  agent_config_id uuid,
  provider text NOT NULL DEFAULT 'sarvam',
  provider_interaction_id text NOT NULL,
  caller_number text,
  destination_number text,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds int CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  status text NOT NULL DEFAULT 'initiated',
  outcome text,
  raw jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id),
  UNIQUE (provider, provider_interaction_id),
  CONSTRAINT calls_agent_fk
    FOREIGN KEY (agent_id, business_id)
    REFERENCES public.ai_agents(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT calls_deployment_fk
    FOREIGN KEY (deployment_id, business_id)
    REFERENCES public.deployments(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT calls_phone_number_fk
    FOREIGN KEY (phone_number_id, business_id)
    REFERENCES public.phone_numbers(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT calls_agent_config_fk
    FOREIGN KEY (agent_config_id, business_id)
    REFERENCES public.agent_configs(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS calls_business_id_idx ON public.calls (business_id);
CREATE INDEX IF NOT EXISTS calls_started_at_idx ON public.calls (business_id, started_at DESC);

DROP TRIGGER IF EXISTS trg_calls_updated_at ON public.calls;
CREATE TRIGGER trg_calls_updated_at
  BEFORE UPDATE ON public.calls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.call_transcripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  call_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  content jsonb NOT NULL DEFAULT '[]'::jsonb,
  language text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT call_transcripts_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS call_transcripts_business_id_idx ON public.call_transcripts (business_id);
CREATE INDEX IF NOT EXISTS call_transcripts_call_id_idx ON public.call_transcripts (call_id);

DROP TRIGGER IF EXISTS trg_call_transcripts_updated_at ON public.call_transcripts;
CREATE TRIGGER trg_call_transcripts_updated_at
  BEFORE UPDATE ON public.call_transcripts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  call_id uuid,
  customer_name text,
  customer_phone text,
  whatsapp_number text,
  enquiry text,
  service_requested text,
  budget text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'follow_up_required', 'converted', 'not_interested', 'closed')),
  source text NOT NULL DEFAULT 'ai_conversation' CHECK (source IN ('ai_conversation', 'whatsapp', 'failed_transfer', 'callback_request', 'enquiry')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leads_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS leads_business_id_idx ON public.leads (business_id);
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON public.leads (business_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_leads_updated_at ON public.leads;
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.transfer_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  call_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('requested', 'initiated', 'connected', 'failed')),
  destination_number text,
  failure_reason text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  initiated_at timestamptz,
  connected_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_logs_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS transfer_logs_business_id_idx ON public.transfer_logs (business_id);
CREATE INDEX IF NOT EXISTS transfer_logs_requested_at_idx ON public.transfer_logs (business_id, requested_at DESC);

DROP TRIGGER IF EXISTS trg_transfer_logs_updated_at ON public.transfer_logs;
CREATE TRIGGER trg_transfer_logs_updated_at
  BEFORE UPDATE ON public.transfer_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.call_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  call_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT call_events_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS call_events_business_id_idx ON public.call_events (business_id);
CREATE INDEX IF NOT EXISTS call_events_occurred_at_idx ON public.call_events (call_id, occurred_at);

DROP TRIGGER IF EXISTS trg_call_events_updated_at ON public.call_events;
CREATE TRIGGER trg_call_events_updated_at
  BEFORE UPDATE ON public.call_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
