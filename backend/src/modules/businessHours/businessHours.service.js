import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { HttpError } from "../../utils/httpError.js";
import {
  assertBusinessExists,
  assertRowBelongsToBusiness,
} from "../../utils/scope.js";
import { invalidateBusinessDemoCache } from "../voiceDemo/voiceDemo.service.js";

export async function getBusinessHours(businessId) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("business_hours")
    .select("*")
    .eq("business_id", businessId)
    .order("day_of_week", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function replaceBusinessHours(businessId, hoursInput, req) {
  await assertBusinessExists(businessId);

  const { data: beforeRows } = await supabase
    .from("business_hours")
    .select("*")
    .eq("business_id", businessId)
    .order("day_of_week", { ascending: true });

  const normalizedRows = hoursInput.map((item) => ({
    business_id: businessId,
    day_of_week: item.day_of_week,
    opens_at: item.is_closed ? null : item.opens_at,
    closes_at: item.is_closed ? null : item.closes_at,
    is_closed: item.is_closed,
  }));

  const { data, error } = await supabase
    .from("business_hours")
    .upsert(normalizedRows, { onConflict: "business_id,day_of_week" })
    .select("*")
    .order("day_of_week", { ascending: true });

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "business_hours.replaced",
    entityType: "business_hours",
    entityId: businessId,
    businessId,
    before: beforeRows || [],
    after: data || [],
  });

  invalidateBusinessDemoCache(businessId);
  return data || [];
}

export async function listBusinessHolidays(businessId) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("business_holidays")
    .select("*")
    .eq("business_id", businessId)
    .order("date", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function createBusinessHoliday(businessId, payload, req) {
  await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("business_holidays")
    .insert({
      business_id: businessId,
      date: payload.date,
      label: payload.label,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new HttpError(
        409,
        "DUPLICATE_HOLIDAY",
        `A holiday already exists for ${payload.date}.`
      );
    }
    throw error;
  }

  await writeAuditLog({
    req,
    action: "business_holiday.created",
    entityType: "business_holiday",
    entityId: data.id,
    businessId,
    before: null,
    after: data,
  });

  invalidateBusinessDemoCache(businessId);
  return data;
}

export async function deleteBusinessHoliday(id, req, businessId = null) {
  if (businessId) {
    await assertBusinessExists(businessId);
  }

  const { data: existing, error: fetchError } = await supabase
    .from("business_holidays")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!existing) {
    throw new HttpError(404, "NOT_FOUND", "Holiday not found.");
  }
  if (businessId) {
    assertRowBelongsToBusiness(existing, businessId, "Holiday");
  }

  const { error } = await supabase
    .from("business_holidays")
    .delete()
    .eq("id", id);

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "business_holiday.deleted",
    entityType: "business_holiday",
    entityId: existing.id,
    businessId: existing.business_id,
    before: existing,
    after: null,
  });

  invalidateBusinessDemoCache(existing.business_id);
  return { deleted: true, id: existing.id };
}
