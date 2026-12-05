import { z } from "zod";

export const ALLOWED_LANGUAGES = [
  "ta",
  "en",
  "hi",
  "te",
  "ml",
  "kn",
  "ta-en",
];

export const uuidParamSchema = z.string().uuid("Invalid UUID identifier.");

export function normalizeE164(raw, defaultCountry = "IN") {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  let candidate = cleaned;
  if (candidate.startsWith("00")) {
    candidate = `+${candidate.slice(2)}`;
  }

  if (candidate.startsWith("+")) {
    return /^\+[1-9]\d{6,14}$/.test(candidate) ? candidate : null;
  }

  if (defaultCountry === "IN") {
    if (/^0\d{10}$/.test(candidate)) {
      candidate = candidate.slice(1);
    }
    if (/^\d{10}$/.test(candidate)) {
      return `+91${candidate}`;
    }
    if (/^91\d{10}$/.test(candidate)) {
      return `+${candidate}`;
    }
  }

  return null;
}

export function isValidIanaTimezone(tz) {
  if (typeof tz !== "string" || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const optionalTrimmedString = (maxLength = 500) =>
  z.preprocess(
    (val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      if (typeof val === "string") {
        const trimmed = val.trim();
        return trimmed === "" ? null : trimmed;
      }
      return val;
    },
    z.string().max(maxLength).nullable().optional()
  );

export const optionalEmailSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim().toLowerCase();
      return trimmed === "" ? null : trimmed;
    }
    return val;
  },
  z.string().email("Must be a valid email address.").nullable().optional()
);

export const optionalUrlSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim();
      return trimmed === "" ? null : trimmed;
    }
    return val;
  },
  z
    .string()
    .refine(isValidHttpUrl, "Must be a valid http(s) URL.")
    .nullable()
    .optional()
);

export const optionalPhoneE164Schema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string" && val.trim() === "") return null;
    return val;
  },
  z
    .string()
    .transform((val, ctx) => {
      const normalized = normalizeE164(val, "IN");
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          message:
            "Phone number must be valid E.164 or a 10-digit Indian number.",
        });
        return z.NEVER;
      }
      return normalized;
    })
    .nullable()
    .optional()
);

export const timezoneSchema = z
  .string()
  .trim()
  .refine(isValidIanaTimezone, "Must be a valid IANA timezone (e.g. Asia/Kolkata).");

export const preferredLanguagesSchema = z
  .array(z.enum(ALLOWED_LANGUAGES))
  .min(1, "Select at least one preferred language.")
  .transform((arr) => [...new Set(arr)]);
