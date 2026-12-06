import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { HttpError } from "../../utils/httpError.js";
import {
  assertBusinessExists,
  assertRowBelongsToBusiness,
} from "../../utils/scope.js";
import { invalidateBusinessDemoCache } from "../voiceDemo/voiceDemo.service.js";

async function findFaqOrThrow(id, businessId = null) {
  const { data, error } = await supabase
    .from("faqs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(404, "NOT_FOUND", "FAQ not found.");
  }
  if (businessId) {
    assertRowBelongsToBusiness(data, businessId, "FAQ");
  }
  return data;
}

export async function listBusinessFaqs(businessId) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("faqs")
    .select("*")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function getBusinessFaq(id, businessId) {
  await assertBusinessExists(businessId);
  return findFaqOrThrow(id, businessId);
}

export async function createBusinessFaq(businessId, payload, req) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("faqs")
    .insert({
      ...payload,
      business_id: businessId,
    })
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "faq.created",
    entityType: "faq",
    entityId: data.id,
    businessId,
    before: null,
    after: data,
  });

  invalidateBusinessDemoCache(businessId);
  return data;
}

export async function updateFaq(id, payload, req, businessId = null) {
  if (businessId) {
    await assertBusinessExists(businessId);
  }
  const existing = await findFaqOrThrow(id, businessId);

  const { data, error } = await supabase
    .from("faqs")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "faq.updated",
    entityType: "faq",
    entityId: data.id,
    businessId: data.business_id,
    before: existing,
    after: data,
  });

  invalidateBusinessDemoCache(data.business_id);
  return data;
}

export async function deleteFaq(id, req, businessId = null) {
  if (businessId) {
    await assertBusinessExists(businessId);
  }
  const existing = await findFaqOrThrow(id, businessId);

  const { error } = await supabase.from("faqs").delete().eq("id", id);
  if (error) throw error;

  await writeAuditLog({
    req,
    action: "faq.deleted",
    entityType: "faq",
    entityId: existing.id,
    businessId: existing.business_id,
    before: existing,
    after: null,
  });

  invalidateBusinessDemoCache(existing.business_id);
  return { deleted: true, id: existing.id };
}
