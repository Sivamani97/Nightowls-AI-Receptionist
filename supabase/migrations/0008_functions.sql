-- 0008_functions.sql
-- Transactional RPC functions for atomic agent configuration versioning and restoration.

CREATE OR REPLACE FUNCTION public.save_agent_config_version(
  p_agent_id uuid,
  p_config jsonb,
  p_note text,
  p_user uuid
)
RETURNS public.agent_configs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_business_id uuid;
  v_next_version int;
  v_new_row public.agent_configs;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required' USING ERRCODE = '42501';
  END IF;

  IF p_config IS NULL OR jsonb_typeof(p_config) <> 'object' THEN
    RAISE EXCEPTION 'p_config must be a non-null JSON object';
  END IF;

  -- Lock the parent agent row to serialize concurrent version writes.
  SELECT business_id
  INTO v_business_id
  FROM public.ai_agents
  WHERE id = p_agent_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'AI agent % not found', p_agent_id;
  END IF;

  SELECT COALESCE(MAX(version), 0) + 1
  INTO v_next_version
  FROM public.agent_configs
  WHERE agent_id = p_agent_id;

  UPDATE public.agent_configs
  SET is_active = false
  WHERE agent_id = p_agent_id
    AND is_active = true;

  INSERT INTO public.agent_configs (
    agent_id,
    business_id,
    version,
    is_active,
    config,
    change_note,
    created_by
  )
  VALUES (
    p_agent_id,
    v_business_id,
    v_next_version,
    true,
    p_config,
    p_note,
    p_user
  )
  RETURNING * INTO v_new_row;

  RETURN v_new_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_agent_config_version(
  p_agent_id uuid,
  p_version int,
  p_user uuid
)
RETURNS public.agent_configs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_source_config jsonb;
  v_new_row public.agent_configs;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required' USING ERRCODE = '42501';
  END IF;

  -- Lock the parent agent row first to prevent race conditions.
  PERFORM 1
  FROM public.ai_agents
  WHERE id = p_agent_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'AI agent % not found', p_agent_id;
  END IF;

  SELECT config
  INTO v_source_config
  FROM public.agent_configs
  WHERE agent_id = p_agent_id
    AND version = p_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Config version % not found for agent %', p_version, p_agent_id;
  END IF;

  SELECT *
  INTO v_new_row
  FROM public.save_agent_config_version(
    p_agent_id,
    v_source_config,
    format('Restored from version %s', p_version),
    p_user
  );

  RETURN v_new_row;
END;
$$;

REVOKE ALL ON FUNCTION public.save_agent_config_version(uuid, jsonb, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_agent_config_version(uuid, jsonb, text, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.restore_agent_config_version(uuid, int, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_agent_config_version(uuid, int, uuid) TO authenticated, service_role;
