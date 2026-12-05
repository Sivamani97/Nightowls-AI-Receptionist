import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import {
  compileAgentInstructions,
  CORE_SAFETY_RULES,
} from "../../utils/compileAgentInstructions.js";
import { HttpError } from "../../utils/httpError.js";
import {
  assertBusinessExists,
  assertRowBelongsToBusiness,
} from "../../utils/scope.js";

export async function assertAgentExists(agentId, businessId = null) {
  const { data, error } = await supabase
    .from("ai_agents")
    .select("*")
    .eq("id", agentId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(404, "NOT_FOUND", "AI agent not found.");
  }
  if (businessId) {
    assertRowBelongsToBusiness(data, businessId, "AI agent");
  }
  return data;
}

export async function listBusinessAgents(businessId) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("ai_agents")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function createAgent(businessId, payload, req) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("ai_agents")
    .insert({
      business_id: businessId,
      name: payload.name,
      voice_provider: payload.voice_provider || "sarvam",
      status: "draft",
      deployment_status: "not_deployed",
    })
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "agent.created",
    entityType: "ai_agent",
    entityId: data.id,
    businessId,
    before: null,
    after: data,
  });

  return data;
}

export async function getAgent(agentId, businessId = null) {
  return assertAgentExists(agentId, businessId);
}

export async function updateAgent(agentId, payload, req, businessId = null) {
  const existing = await assertAgentExists(agentId, businessId);

  const { data, error } = await supabase
    .from("ai_agents")
    .update(payload)
    .eq("id", agentId)
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "agent.updated",
    entityType: "ai_agent",
    entityId: data.id,
    businessId: data.business_id,
    before: existing,
    after: data,
  });

  return data;
}

export async function previewAgentInstructions(agentId) {
  const agent = await assertAgentExists(agentId);
  const business = await assertBusinessExists(agent.business_id);

  const [
    configRes,
    servicesRes,
    faqsRes,
    hoursRes,
    holidaysRes,
  ] = await Promise.all([
    supabase
      .from("agent_configs")
      .select("*")
      .eq("agent_id", agentId)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("services")
      .select("*")
      .eq("business_id", agent.business_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("faqs")
      .select("*")
      .eq("business_id", agent.business_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("business_hours")
      .select("*")
      .eq("business_id", agent.business_id)
      .order("day_of_week", { ascending: true }),
    supabase
      .from("business_holidays")
      .select("*")
      .eq("business_id", agent.business_id)
      .order("date", { ascending: true }),
  ]);

  if (configRes.error) throw configRes.error;
  if (servicesRes.error) throw servicesRes.error;
  if (faqsRes.error) throw faqsRes.error;
  if (hoursRes.error) throw hoursRes.error;
  if (holidaysRes.error) throw holidaysRes.error;

  if (!configRes.data) {
    throw new HttpError(
      409,
      "NO_ACTIVE_CONFIG",
      "No active configuration found for this agent. Save a configuration version first."
    );
  }

  const instructions = compileAgentInstructions(
    business,
    configRes.data.config,
    servicesRes.data || [],
    faqsRes.data || [],
    hoursRes.data || [],
    holidaysRes.data || []
  );

  return {
    agentId: agent.id,
    businessId: business.id,
    version: configRes.data.version,
    instructions,
    coreSafetyRules: CORE_SAFETY_RULES,
  };
}
