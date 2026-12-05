-- 0005_whatsapp.sql
-- WhatsApp messaging, accounts, templates, consents, and webhook event tables.
-- Note: token_secret_ref stores a secret reference identifier only; encrypted token storage
-- will be implemented in the WhatsApp integration phase.

CREATE TABLE IF NOT EXISTS public.whatsapp_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE RESTRICT,
  waba_id text NOT NULL,
  phone_number_id text NOT NULL,
  display_phone_number text,
  connection_status text NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('pending', 'connected', 'disconnected', 'error')),
  token_secret_ref text,
  token_expires_at timestamptz,
  webhook_subscribed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id)
);

CREATE INDEX IF NOT EXISTS whatsapp_accounts_business_id_idx ON public.whatsapp_accounts (business_id);

DROP TRIGGER IF EXISTS trg_whatsapp_accounts_updated_at ON public.whatsapp_accounts;
CREATE TRIGGER trg_whatsapp_accounts_updated_at
  BEFORE UPDATE ON public.whatsapp_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  name text NOT NULL,
  language text NOT NULL,
  category text,
  provider_template_id text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id)
);

CREATE INDEX IF NOT EXISTS whatsapp_templates_business_id_idx ON public.whatsapp_templates (business_id);

DROP TRIGGER IF EXISTS trg_whatsapp_templates_updated_at ON public.whatsapp_templates;
CREATE TRIGGER trg_whatsapp_templates_updated_at
  BEFORE UPDATE ON public.whatsapp_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  call_id uuid,
  whatsapp_account_id uuid NOT NULL,
  to_number text NOT NULL,
  message_type text NOT NULL,
  template_id uuid,
  provider_message_id text,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
  error jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT whatsapp_messages_call_fk
    FOREIGN KEY (call_id, business_id)
    REFERENCES public.calls(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT whatsapp_messages_account_fk
    FOREIGN KEY (whatsapp_account_id, business_id)
    REFERENCES public.whatsapp_accounts(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT whatsapp_messages_template_fk
    FOREIGN KEY (template_id, business_id)
    REFERENCES public.whatsapp_templates(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS whatsapp_messages_business_id_idx ON public.whatsapp_messages (business_id);
CREATE INDEX IF NOT EXISTS whatsapp_messages_created_at_idx ON public.whatsapp_messages (business_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_messages_provider_message_uniq
  ON public.whatsapp_messages (whatsapp_account_id, provider_message_id)
  WHERE provider_message_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_whatsapp_messages_updated_at ON public.whatsapp_messages;
CREATE TRIGGER trg_whatsapp_messages_updated_at
  BEFORE UPDATE ON public.whatsapp_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  customer_number text NOT NULL,
  status text NOT NULL DEFAULT 'opted_in' CHECK (status IN ('opted_in', 'opted_out', 'pending')),
  source text,
  consented_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, customer_number)
);

CREATE INDEX IF NOT EXISTS whatsapp_consents_business_id_idx ON public.whatsapp_consents (business_id);

DROP TRIGGER IF EXISTS trg_whatsapp_consents_updated_at ON public.whatsapp_consents;
CREATE TRIGGER trg_whatsapp_consents_updated_at
  BEFORE UPDATE ON public.whatsapp_consents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_webhook_events_created_at_idx ON public.whatsapp_webhook_events (created_at DESC);

DROP TRIGGER IF EXISTS trg_whatsapp_webhook_events_updated_at ON public.whatsapp_webhook_events;
CREATE TRIGGER trg_whatsapp_webhook_events_updated_at
  BEFORE UPDATE ON public.whatsapp_webhook_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
