-- supabase/tests/integrity.sql
-- Database integrity verification script.
-- Safe to run in Supabase SQL Editor: wrapped in BEGIN ... ROLLBACK so no test rows persist.
-- Every negative test MUST raise the expected constraint violation; if any bad insert succeeds,
-- the script raises an exception and fails loudly.

BEGIN;

DO $$
DECLARE
  v_biz_a uuid;
  v_biz_b uuid;
  v_agent_a uuid;
  v_agent_b uuid;
  v_phone_a uuid;
  v_cfg_a1 uuid;
  v_cfg_a2 uuid;
  v_cfg_a3 uuid;
  v_dep_a uuid;
BEGIN
  -- Setup two isolated test businesses
  INSERT INTO public.businesses (name, status, owner_name, owner_mobile)
  VALUES ('__integrity_test_biz_a', 'active', 'Owner A', '+910000000011')
  RETURNING id INTO v_biz_a;

  INSERT INTO public.businesses (name, status, owner_name, owner_mobile)
  VALUES ('__integrity_test_biz_b', 'active', 'Owner B', '+910000000012')
  RETURNING id INTO v_biz_b;

  INSERT INTO public.ai_agents (business_id, name, status)
  VALUES (v_biz_a, 'Agent A', 'draft')
  RETURNING id INTO v_agent_a;

  INSERT INTO public.ai_agents (business_id, name, status)
  VALUES (v_biz_b, 'Agent B', 'draft')
  RETURNING id INTO v_agent_b;

  INSERT INTO public.phone_numbers (business_id, phone_number, telephony_provider, assigned_agent_id, status)
  VALUES (v_biz_a, '+919999900001', 'exotel', v_agent_a, 'active')
  RETURNING id INTO v_phone_a;

  -- Create config v1 via RPC
  SELECT id INTO v_cfg_a1
  FROM public.save_agent_config_version(
    v_agent_a,
    '{"general":{"agentName":"Test A"}}'::jsonb,
    'Initial v1',
    NULL
  );

  -- 1. Cross-business FK rejection: deployment for business A referencing business B's agent MUST fail
  BEGIN
    INSERT INTO public.deployments (business_id, agent_id, phone_number_id, agent_config_id, status)
    VALUES (v_biz_a, v_agent_b, v_phone_a, v_cfg_a1, 'active');
    RAISE EXCEPTION 'TEST FAILED: Cross-business deployment FK was not rejected';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS 1: Cross-business deployment FK rejected as expected';
  END;

  -- 1b. Cross-business FK rejection on phone_numbers.assigned_agent_id
  BEGIN
    UPDATE public.phone_numbers
    SET assigned_agent_id = v_agent_b
    WHERE id = v_phone_a;
    RAISE EXCEPTION 'TEST FAILED: Cross-business phone_numbers.assigned_agent_id FK was not rejected';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS 1b: Cross-business phone_numbers.assigned_agent_id FK rejected as expected';
  END;

  -- 2. Duplicate active phone deployment rejection
  INSERT INTO public.deployments (business_id, agent_id, phone_number_id, agent_config_id, status)
  VALUES (v_biz_a, v_agent_a, v_phone_a, v_cfg_a1, 'active')
  RETURNING id INTO v_dep_a;

  BEGIN
    INSERT INTO public.deployments (business_id, agent_id, phone_number_id, agent_config_id, status)
    VALUES (v_biz_a, v_agent_a, v_phone_a, v_cfg_a1, 'pending');
    RAISE EXCEPTION 'TEST FAILED: Duplicate active phone deployment was not rejected';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS 2: Duplicate active phone deployment rejected as expected';
  END;

  -- 3. Duplicate (provider, provider_interaction_id) rejection on calls
  INSERT INTO public.calls (business_id, agent_id, deployment_id, phone_number_id, agent_config_id, provider, provider_interaction_id)
  VALUES (v_biz_a, v_agent_a, v_dep_a, v_phone_a, v_cfg_a1, 'sarvam', 'int_unique_123');

  BEGIN
    INSERT INTO public.calls (business_id, agent_id, deployment_id, phone_number_id, agent_config_id, provider, provider_interaction_id)
    VALUES (v_biz_a, v_agent_a, v_dep_a, v_phone_a, v_cfg_a1, 'sarvam', 'int_unique_123');
    RAISE EXCEPTION 'TEST FAILED: Duplicate provider_interaction_id was not rejected';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS 3: Duplicate provider_interaction_id rejected as expected';
  END;

  -- 4. Config version uniqueness (agent_id, version)
  BEGIN
    INSERT INTO public.agent_configs (agent_id, business_id, version, is_active, config)
    VALUES (v_agent_a, v_biz_a, 1, false, '{"general":{"agentName":"Dup v1"}}'::jsonb);
    RAISE EXCEPTION 'TEST FAILED: Duplicate (agent_id, version) was not rejected';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS 4: Duplicate (agent_id, version) rejected as expected';
  END;

  -- 5. Single active config per agent (partial unique index WHERE is_active = true)
  BEGIN
    INSERT INTO public.agent_configs (agent_id, business_id, version, is_active, config)
    VALUES (v_agent_a, v_biz_a, 99, true, '{"general":{"agentName":"Second Active"}}'::jsonb);
    RAISE EXCEPTION 'TEST FAILED: Second active config for same agent was not rejected';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS 5: Single active config per agent enforced as expected';
  END;

  -- 6. Atomic save_agent_config_version and restore_agent_config_version
  SELECT id INTO v_cfg_a2
  FROM public.save_agent_config_version(
    v_agent_a,
    '{"general":{"agentName":"Test A v2"}}'::jsonb,
    'Update v2',
    NULL
  );

  SELECT id INTO v_cfg_a3
  FROM public.restore_agent_config_version(v_agent_a, 1, NULL);

  IF (SELECT count(*) FROM public.agent_configs WHERE agent_id = v_agent_a AND is_active = true) <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: Expected exactly 1 active config after save + restore';
  END IF;

  IF (SELECT version FROM public.agent_configs WHERE id = v_cfg_a3) <> 3 THEN
    RAISE EXCEPTION 'TEST FAILED: Expected restored config to be version 3';
  END IF;

  RAISE NOTICE 'PASS 6: Atomic config versioning and restore verified (v1 -> v2 -> v3)';
END;
$$;

ROLLBACK;
