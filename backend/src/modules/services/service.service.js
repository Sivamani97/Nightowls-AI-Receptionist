import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { HttpError } from "../../utils/httpError.js";
import {
  assertBusinessExists,
  assertRowBelongsToBusiness,
} from "../../utils/scope.js";
import { invalidateBusinessDemoCache } from "../voiceDemo/voiceDemo.service.js";

async function findServiceOrThrow(id, businessId = null) {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(404, "NOT_FOUND", "Service not found.");
  }
  if (businessId) {
    assertRowBelongsToBusiness(data, businessId, "Service");
  }
  return data;
}

export async function listBusinessServices(businessId) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function getBusinessService(id, businessId) {
  await assertBusinessExists(businessId);
  return findServiceOrThrow(id, businessId);
}

export async function createBusinessService(businessId, payload, req) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("services")
    .insert({
      ...payload,
      business_id: businessId,
    })
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "service.created",
    entityType: "service",
    entityId: data.id,
    businessId,
    before: null,
    after: data,
  });

  invalidateBusinessDemoCache(businessId);
  return data;
}

export async function updateService(id, payload, req, businessId = null) {
  if (businessId) {
    await assertBusinessExists(businessId);
  }
  const existing = await findServiceOrThrow(id, businessId);

  const { data, error } = await supabase
    .from("services")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "service.updated",
    entityType: "service",
    entityId: data.id,
    businessId: data.business_id,
    before: existing,
    after: data,
  });

  invalidateBusinessDemoCache(data.business_id);
  return data;
}

export async function deleteService(id, req, businessId = null) {
  if (businessId) {
    await assertBusinessExists(businessId);
  }
  const existing = await findServiceOrThrow(id, businessId);

  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) throw error;

  await writeAuditLog({
    req,
    action: "service.deleted",
    entityType: "service",
    entityId: existing.id,
    businessId: existing.business_id,
    before: existing,
    after: null,
  });

  invalidateBusinessDemoCache(existing.business_id);
  return { deleted: true, id: existing.id };
}
