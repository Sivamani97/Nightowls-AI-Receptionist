import { z } from "zod";
import {
  optionalEmailSchema,
  optionalPhoneE164Schema,
  optionalTrimmedString,
  optionalUrlSchema,
  preferredLanguagesSchema,
  timezoneSchema,
  uuidParamSchema,
} from "../../utils/validation.js";

export const BUSINESS_STATUSES = ["draft", "active", "suspended", "archived"];

export const SORT_OPTIONS = [
  "created_at_desc",
  "created_at_asc",
  "name_asc",
  "name_desc",
  "updated_at_desc",
];

export const businessIdParamsSchema = z.object({
  businessId: uuidParamSchema,
});

export const listBusinessesQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  status: z.enum(BUSINESS_STATUSES).optional(),
  includeArchived: z
    .preprocess((val) => {
      if (val === "true" || val === true) return true;
      if (val === "false" || val === false || val === undefined || val === "")
        return false;
      return val;
    }, z.boolean())
    .optional()
    .default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(SORT_OPTIONS).default("created_at_desc"),
});

export const createBusinessBodySchema = z.object({
  name: z.string().trim().min(1, "Business name is required.").max(200),
  category: optionalTrimmedString(120),
  description: optionalTrimmedString(2000),
  email: optionalEmailSchema,
  contact_number: optionalPhoneE164Schema,
  owner_name: optionalTrimmedString(160),
  owner_mobile: optionalPhoneE164Schema,
  address: optionalTrimmedString(500),
  website: optionalUrlSchema,
  google_maps_url: optionalUrlSchema,
  timezone: timezoneSchema.default("Asia/Kolkata"),
  preferred_languages: preferredLanguagesSchema.default(["ta", "en"]),
});

export const updateBusinessBodySchema = createBusinessBodySchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided for update.",
  });

export const activityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
