import { supabase } from "../config/supabase.js";
import { HttpError } from "./httpError.js";

export async function assertBusinessExists(businessId) {
  const { data, error } = await supabase
    .from("businesses")
    .select("*")
    .eq("id", businessId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new HttpError(404, "NOT_FOUND", "Business not found.");
  }

  return data;
}

export function assertRowBelongsToBusiness(
  row,
  businessId,
  resourceName = "Resource"
) {
  if (!row || row.business_id !== businessId) {
    throw new HttpError(404, "NOT_FOUND", `${resourceName} not found.`);
  }
  return row;
}
