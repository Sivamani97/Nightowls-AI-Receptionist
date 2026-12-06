-- 0007_rls.sql
-- Row Level Security (RLS) and privilege hardening.
--
-- Defense-in-depth note:
-- The Nightowls backend connects with the Supabase service_role key (which bypasses RLS).
-- Enabling RLS on every application table and revoking all privileges from the `anon`
-- role ensures that if the public anon key or an authenticated user token is ever used
-- directly against the Data API, only active rows in `public.admin_users` are permitted
-- access and anonymous callers receive zero access.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.admin_users au
      WHERE au.user_id = auth.uid()
        AND au.is_active = true
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- Revoke default privileges from anon across all existing and future tables.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;

-- Grant explicit schema and table privileges to service_role (backend) and authenticated (RLS-guarded).
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- Enable RLS on every application table.
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_numbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

-- Standard admin-only policies for mutable operational tables.
DO $$
DECLARE
  tbl text;
  full_access_tables text[] := ARRAY[
    'admin_users',
    'phone_numbers',
    'ai_agents',
    'agent_configs',
    'deployments',
    'transfer_settings',
    'services',
    'faqs',
    'business_hours',
    'business_holidays',
    'business_documents',
    'calls',
    'call_transcripts',
    'leads',
    'transfer_logs',
    'call_events',
    'whatsapp_accounts',
    'whatsapp_templates',
    'whatsapp_messages',
    'whatsapp_consents',
    'whatsapp_webhook_events',
    'usage_logs',
    'provider_costs',
    'webhook_events'
  ];
BEGIN
  FOREACH tbl IN ARRAY full_access_tables LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS admin_all ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY admin_all ON public.%I FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));',
      tbl
    );
  END LOOP;
END;
$$;

-- Businesses: SELECT, INSERT, UPDATE for admins (archived, never hard-deleted).
GRANT SELECT, INSERT, UPDATE ON public.businesses TO authenticated;
DROP POLICY IF EXISTS admin_select ON public.businesses;
CREATE POLICY admin_select ON public.businesses
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS admin_insert ON public.businesses;
CREATE POLICY admin_insert ON public.businesses
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS admin_update ON public.businesses;
CREATE POLICY admin_update ON public.businesses
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- Audit logs: append-only (SELECT and INSERT only; no UPDATE or DELETE policy).
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
DROP POLICY IF EXISTS admin_select ON public.audit_logs;
CREATE POLICY admin_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS admin_insert ON public.audit_logs;
CREATE POLICY admin_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));
