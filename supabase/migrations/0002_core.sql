-- 0002_core.sql
-- Core tenant, admin, agent, phone number, config, deployment, and transfer tables.

CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  description text,
  email text,
  contact_number text,
  owner_name text,
  owner_mobile text,
  address text,
  website text,
  google_maps_url text,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  preferred_languages text[] NOT NULL DEFAULT ARRAY['ta', 'en']::text[],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'suspended', 'archived')),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS businesses_status_idx ON public.businesses (status);
CREATE INDEX IF NOT EXISTS businesses_created_at_idx ON public.businesses (created_at DESC);

DROP TRIGGER IF EXISTS trg_businesses_updated_at ON public.businesses;
CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ai_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  name text NOT NULL,
  voice_provider text NOT NULL DEFAULT 'sarvam',
  provider_agent_id text,
  provider_version text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'active', 'paused', 'archived')),
  deployment_status text NOT NULL DEFAULT 'not_deployed' CHECK (deployment_status IN ('not_deployed', 'deploying', 'deployed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id)
);

CREATE INDEX IF NOT EXISTS ai_agents_business_id_idx ON public.ai_agents (business_id);
CREATE UNIQUE INDEX IF NOT EXISTS ai_agents_provider_agent_id_uniq
  ON public.ai_agents (provider_agent_id)
  WHERE provider_agent_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_ai_agents_updated_at ON public.ai_agents;
CREATE TRIGGER trg_ai_agents_updated_at
  BEFORE UPDATE ON public.ai_agents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.phone_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  phone_number text NOT NULL UNIQUE,
  telephony_provider text NOT NULL,
  provider_connection_id text,
  provider_number_id text,
  country text NOT NULL DEFAULT 'IN',
  connection_status text NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('pending', 'connected', 'disconnected', 'error')),
  assigned_agent_id uuid,
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive', 'active', 'disconnected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id),
  CONSTRAINT phone_numbers_assigned_agent_fk
    FOREIGN KEY (assigned_agent_id, business_id)
    REFERENCES public.ai_agents(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS phone_numbers_business_id_idx ON public.phone_numbers (business_id);

DROP TRIGGER IF EXISTS trg_phone_numbers_updated_at ON public.phone_numbers;
CREATE TRIGGER trg_phone_numbers_updated_at
  BEFORE UPDATE ON public.phone_numbers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.agent_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  version int NOT NULL CHECK (version > 0),
  is_active boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL,
  change_note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id),
  UNIQUE (agent_id, version),
  CONSTRAINT agent_configs_agent_fk
    FOREIGN KEY (agent_id, business_id)
    REFERENCES public.ai_agents(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS agent_configs_business_id_idx ON public.agent_configs (business_id);
CREATE INDEX IF NOT EXISTS agent_configs_agent_id_idx ON public.agent_configs (agent_id);
CREATE UNIQUE INDEX IF NOT EXISTS agent_configs_one_active_per_agent_uniq
  ON public.agent_configs (agent_id)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_agent_configs_updated_at ON public.agent_configs;
CREATE TRIGGER trg_agent_configs_updated_at
  BEFORE UPDATE ON public.agent_configs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.deployments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  agent_id uuid NOT NULL,
  phone_number_id uuid NOT NULL,
  agent_config_id uuid NOT NULL,
  provider_deployment_id text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'failed', 'retired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, business_id),
  CONSTRAINT deployments_agent_fk
    FOREIGN KEY (agent_id, business_id)
    REFERENCES public.ai_agents(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT deployments_phone_number_fk
    FOREIGN KEY (phone_number_id, business_id)
    REFERENCES public.phone_numbers(id, business_id)
    ON DELETE RESTRICT,
  CONSTRAINT deployments_agent_config_fk
    FOREIGN KEY (agent_config_id, business_id)
    REFERENCES public.agent_configs(id, business_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS deployments_business_id_idx ON public.deployments (business_id);
CREATE UNIQUE INDEX IF NOT EXISTS deployments_one_active_per_phone_uniq
  ON public.deployments (phone_number_id)
  WHERE status IN ('pending', 'active', 'paused');
CREATE UNIQUE INDEX IF NOT EXISTS deployments_provider_deployment_id_uniq
  ON public.deployments (provider_deployment_id)
  WHERE provider_deployment_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_deployments_updated_at ON public.deployments;
CREATE TRIGGER trg_deployments_updated_at
  BEFORE UPDATE ON public.deployments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.transfer_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE RESTRICT,
  owner_name text,
  owner_mobile text,
  transfer_enabled boolean NOT NULL DEFAULT false,
  trigger_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  failure_action text NOT NULL DEFAULT 'callback_lead' CHECK (failure_action IN ('callback_lead', 'return_to_agent', 'voicemail')),
  after_hours_behaviour text NOT NULL DEFAULT 'take_message',
  uses_business_hours boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transfer_settings_business_id_idx ON public.transfer_settings (business_id);

DROP TRIGGER IF EXISTS trg_transfer_settings_updated_at ON public.transfer_settings;
CREATE TRIGGER trg_transfer_settings_updated_at
  BEFORE UPDATE ON public.transfer_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
