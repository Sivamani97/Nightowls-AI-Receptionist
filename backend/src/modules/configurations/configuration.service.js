import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { CORE_SAFETY_RULES } from "../../utils/compileAgentInstructions.js";
import { HttpError } from "../../utils/httpError.js";
import { assertAgentExists } from "../agents/agent.service.js";
import { invalidateAgentDemoCache } from "../voiceDemo/voiceDemo.service.js";

function normalizeRpcRow(data) {
  if (Array.isArray(data)) return data[0] || null;
  return data || null;
}

export async function getActiveAgentConfig(agentId) {
  await assertAgentExists(agentId);

  const { data, error } = await supabase
    .from("agent_configs")
    .select("*")
    .eq("agent_id", agentId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;

  return {
    activeConfig: data || null,
    coreSafetyRules: CORE_SAFETY_RULES,
  };
}

export async function saveNewAgentConfigVersion(
  agentId,
  { config, change_note },
  req
) {
  const agent = await assertAgentExists(agentId);

  const { data: previousActive } = await supabase
    .from("agent_configs")
    .select("id, version, is_active, change_note")
    .eq("agent_id", agentId)
    .eq("is_active", true)
    .maybeSingle();

  const { data, error } = await supabase.rpc("save_agent_config_version", {
    p_agent_id: agentId,
    p_config: config,
    p_note: change_note,
    p_user: req.user?.id || null,
  });

  if (error) throw error;

  const saved = normalizeRpcRow(data);
  if (!saved) {
    throw new HttpError(
      500,
      "INTERNAL_ERROR",
      "Configuration version could not be saved."
    );
  }

  await writeAuditLog({
    req,
    action: "agent_config.version_saved",
    entityType: "agent_config",
    entityId: saved.id,
    businessId: agent.business_id,
    before: previousActive || null,
    after: {
      id: saved.id,
      version: saved.version,
      is_active: saved.is_active,
      change_note: saved.change_note,
    },
  });

  invalidateAgentDemoCache(agentId);
  return saved;
}

export async function listAgentConfigVersions(agentId) {
  await assertAgentExists(agentId);

  const { data, error } = await supabase
    .from("agent_configs")
    .select("id, agent_id, business_id, version, is_active, change_note, created_by, created_at")
    .eq("agent_id", agentId)
    .order("version", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getAgentConfigVersion(agentId, version) {
  await assertAgentExists(agentId);

  const { data, error } = await supabase
    .from("agent_configs")
    .select("*")
    .eq("agent_id", agentId)
    .eq("version", version)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(
      404,
      "NOT_FOUND",
      `Configuration version ${version} not found.`
    );
  }

  return data;
}

export async function restoreAgentConfigVersion(agentId, version, req) {
  const agent = await assertAgentExists(agentId);

  const target = await getAgentConfigVersion(agentId, version);

  const { data: previousActive } = await supabase
    .from("agent_configs")
    .select("id, version, is_active")
    .eq("agent_id", agentId)
    .eq("is_active", true)
    .maybeSingle();

  const { data, error } = await supabase.rpc("restore_agent_config_version", {
    p_agent_id: agentId,
    p_version: version,
    p_user: req.user?.id || null,
  });

  if (error) throw error;

  const restored = normalizeRpcRow(data);
  if (!restored) {
    throw new HttpError(
      500,
      "INTERNAL_ERROR",
      "Configuration version could not be restored."
    );
  }

  await writeAuditLog({
    req,
    action: "agent_config.version_restored",
    entityType: "agent_config",
    entityId: restored.id,
    businessId: agent.business_id,
    before: previousActive || null,
    after: {
      id: restored.id,
      version: restored.version,
      restored_from_version: target.version,
      change_note: restored.change_note,
    },
  });

  invalidateAgentDemoCache(agentId);
  return restored;
}
