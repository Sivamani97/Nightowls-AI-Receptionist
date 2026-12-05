import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { HttpError } from "../../utils/httpError.js";
import { assertBusinessExists } from "../../utils/scope.js";

function sanitizeLikePattern(value) {
  return value.replace(/[%_,()]/g, "\\$&");
}

function getSortConfig(sort) {
  switch (sort) {
    case "created_at_asc":
      return { column: "created_at", ascending: true };
    case "name_asc":
      return { column: "name", ascending: true };
    case "name_desc":
      return { column: "name", ascending: false };
    case "updated_at_desc":
      return { column: "updated_at", ascending: false };
    case "created_at_desc":
    default:
      return { column: "created_at", ascending: false };
  }
}

export async function listBusinesses({
  search,
  status,
  includeArchived,
  page,
  pageSize,
  sort,
}) {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const sortCfg = getSortConfig(sort);

  let query = supabase
    .from("businesses")
    .select("*", { count: "exact" })
    .order(sortCfg.column, { ascending: sortCfg.ascending })
    .range(from, to);

  if (status) {
    query = query.eq("status", status);
  } else if (!includeArchived) {
    query = query.neq("status", "archived");
  }

  if (search) {
    const safe = sanitizeLikePattern(search);
    query = query.or(
      `name.ilike.%${safe}%,category.ilike.%${safe}%,owner_name.ilike.%${safe}%,email.ilike.%${safe}%`
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
  };
}

export async function getBusiness(businessId) {
  return assertBusinessExists(businessId);
}

export async function createBusiness(payload, req) {
  const insertRow = {
    ...payload,
    status: "draft",
  };

  const { data, error } = await supabase
    .from("businesses")
    .insert(insertRow)
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "business.created",
    entityType: "business",
    entityId: data.id,
    businessId: data.id,
    before: null,
    after: data,
  });

  return data;
}

export async function updateBusiness(businessId, payload, req) {
  const existing = await assertBusinessExists(businessId);

  const { data, error } = await supabase
    .from("businesses")
    .update(payload)
    .eq("id", businessId)
    .select("*")
    .single();

  if (error) throw error;

  await writeAuditLog({
    req,
    action: "business.updated",
    entityType: "business",
    entityId: data.id,
    businessId: data.id,
    before: existing,
    after: data,
  });

  return data;
}

export async function transitionBusinessStatus(businessId, action, req) {
  const existing = await assertBusinessExists(businessId);

  let nextPatch;
  switch (action) {
    case "activate": {
      if (existing.status === "archived") {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          "Archived business must be restored before activation."
        );
      }
      if (existing.status === "active") {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          "Business is already active."
        );
      }
      const missing = [];
      if (!existing.name?.trim()) missing.push("name");
      if (!existing.owner_name?.trim()) missing.push("owner name");
      if (!existing.owner_mobile?.trim()) missing.push("owner mobile");
      if (missing.length > 0) {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          `Cannot activate business: missing required field(s): ${missing.join(", ")}.`
        );
      }
      nextPatch = { status: "active", archived_at: null };
      break;
    }

    case "suspend": {
      if (existing.status !== "active") {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          "Only active businesses can be suspended."
        );
      }
      nextPatch = { status: "suspended" };
      break;
    }

    case "archive": {
      if (existing.status === "archived") {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          "Business is already archived."
        );
      }
      nextPatch = {
        status: "archived",
        archived_at: new Date().toISOString(),
      };
      break;
    }

    case "restore": {
      if (existing.status !== "archived") {
        throw new HttpError(
          409,
          "INVALID_STATE_TRANSITION",
          "Only archived businesses can be restored."
        );
      }
      nextPatch = { status: "draft", archived_at: null };
      break;
    }

    default:
      throw new HttpError(400, "INVALID_ACTION", "Unsupported status action.");
  }

  const { data, error } = await supabase
    .from("businesses")
    .update(nextPatch)
    .eq("id", businessId)
    .select("*")
    .single();

  if (error) throw error;

  const actionNames = {
    activate: "business.activated",
    suspend: "business.suspended",
    archive: "business.archived",
    restore: "business.restored",
  };

  await writeAuditLog({
    req,
    action: actionNames[action],
    entityType: "business",
    entityId: data.id,
    businessId: data.id,
    before: existing,
    after: data,
  });

  return data;
}

export async function listBusinessActivity(businessId, { page, pageSize }) {
  await assertBusinessExists(businessId);

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
  };
}
