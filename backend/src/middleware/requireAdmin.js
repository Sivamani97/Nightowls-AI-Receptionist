import { supabase } from "../config/supabase.js";
import { HttpError } from "../utils/httpError.js";

export async function requireAdmin(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== "string") {
      return next(
        new HttpError(401, "UNAUTHENTICATED", "Authentication required.")
      );
    }

    const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
    if (!match) {
      return next(
        new HttpError(
          401,
          "UNAUTHENTICATED",
          "Missing or malformed authorization header."
        )
      );
    }

    const token = match[1];
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return next(
        new HttpError(
          401,
          "UNAUTHENTICATED",
          "Invalid or expired authentication token."
        )
      );
    }

    const { data: adminRow, error: adminError } = await supabase
      .from("admin_users")
      .select("id, user_id, email, role, is_active")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) {
      return next(adminError);
    }

    if (!adminRow || !adminRow.is_active || adminRow.role !== "admin") {
      return next(
        new HttpError(403, "FORBIDDEN", "This account is not authorised.")
      );
    }

    req.user = {
      id: data.user.id,
      email: adminRow.email || data.user.email,
      role: adminRow.role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
