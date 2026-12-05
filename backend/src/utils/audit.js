import { supabase } from "../config/supabase.js";
import { logger } from "./logger.js";

const REDACTED_KEYS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "secret",
  "service_role_key",
  "password",
  "authorization",
  "token_secret_ref",
]);

function sanitizeAuditPayload(value) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    return value.map(sanitizeAuditPayload);
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeAuditPayload(v);
      }
    }
    return out;
  }
  return value;
}

export async function writeAuditLog({
  req,
  action,
  entityType,
  entityId = null,
  businessId = null,
  before = null,
  after = null,
}) {
  const entry = {
    actor_user_id: req?.user?.id || null,
    actor_email: req?.user?.email || null,
    action,
    entity_type: entityType,
    entity_id: entityId,
    business_id: businessId,
    before: sanitizeAuditPayload(before),
    after: sanitizeAuditPayload(after),
    ip: req?.ip || null,
  };

  const { error } = await supabase.from("audit_logs").insert(entry);
  if (error) {
    logger.error(
      { err: error, action, entityType, entityId },
      "Failed to write audit_logs entry"
    );
  }
}
