import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_URL: z.string().trim().url("SUPABASE_URL must be a valid URL"),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .trim()
    .min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  ADMIN_EMAILS: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((val) =>
      val
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)
    )
    .pipe(
      z.array(z.string().email("Each entry in ADMIN_EMAILS must be a valid email"))
    ),
  FRONTEND_ORIGIN: z
    .string()
    .trim()
    .min(1, "FRONTEND_ORIGIN is required")
    .transform((val) =>
      val
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean)
    )
    .pipe(
      z
        .array(z.string().url("Each entry in FRONTEND_ORIGIN must be a valid origin URL"))
        .min(1, "FRONTEND_ORIGIN must contain at least one valid origin")
    ),
  TRUST_PROXY: z.string().trim().optional(),
  SARVAM_API_KEY: z.string().trim().optional().default(""),
});

function parseTrustProxy(rawValue, nodeEnv) {
  if (rawValue === undefined || rawValue === "") {
    return nodeEnv === "production" ? 1 : 0;
  }
  if (rawValue === "true") return true;
  if (rawValue === "false") return false;
  const asNum = Number(rawValue);
  if (Number.isInteger(asNum) && asNum >= 0) {
    return asNum;
  }
  throw new Error(
    `Invalid TRUST_PROXY value "${rawValue}". Expected a non-negative integer, "true", or "false".`
  );
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Environment configuration validation failed:\n${formatted}`);
}

const data = parsed.data;
const trustProxy = parseTrustProxy(data.TRUST_PROXY, data.NODE_ENV);

export const env = Object.freeze({
  port: data.PORT,
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === "production",
  isDevelopment: data.NODE_ENV === "development",
  isTest: data.NODE_ENV === "test",
  supabaseUrl: data.SUPABASE_URL,
  supabaseServiceRoleKey: data.SUPABASE_SERVICE_ROLE_KEY,
  adminEmails: Object.freeze(data.ADMIN_EMAILS),
  frontendOrigins: Object.freeze(data.FRONTEND_ORIGIN),
  trustProxy,
  sarvamApiKey: data.SARVAM_API_KEY,
});
