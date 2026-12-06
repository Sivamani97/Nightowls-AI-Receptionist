import { z } from "zod";
import {
  ALLOWED_LANGUAGES,
  optionalEmailSchema,
  optionalPhoneE164Schema,
  optionalTrimmedString,
  optionalUrlSchema,
  timezoneSchema,
  uuidParamSchema,
} from "../../utils/validation.js";

export const businessImportParamsSchema = z.object({
  businessId: uuidParamSchema,
});

const importedServiceSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: optionalTrimmedString(100),
  description: optionalTrimmedString(1000),
  price: z
    .union([z.number().nonnegative().max(100000000), z.null()])
    .optional()
    .default(null),
  price_note: optionalTrimmedString(200),
  currency: z.string().trim().min(1).max(10).default("INR"),
  is_active: z.boolean().default(true),
});

const importedFaqSchema = z.object({
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(2500),
  language: z.enum(ALLOWED_LANGUAGES).default("en"),
  is_active: z.boolean().default(true),
});

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const importedHourSchema = z.object({
  day_of_week: z.coerce.number().int().min(0).max(6),
  opens_at: z.string().trim().regex(timeRegex).nullable().optional(),
  closes_at: z.string().trim().regex(timeRegex).nullable().optional(),
  is_closed: z.boolean().default(false),
});

const importedHolidaySchema = z.object({
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  label: z.string().trim().min(1).max(160),
});

export const applyImportedKnowledgeBodySchema = z.object({
  applyProfile: z.boolean().default(true),
  replaceServices: z.boolean().default(false),
  replaceFaqs: z.boolean().default(false),
  applyHours: z.boolean().default(true),
  applyHolidays: z.boolean().default(true),
  applyAgentConfig: z.boolean().default(true),
  change_note: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .default("Imported client details from document"),
  data: z.object({
    businessProfile: z
      .object({
        name: optionalTrimmedString(200),
        category: optionalTrimmedString(120),
        description: optionalTrimmedString(2000),
        email: optionalEmailSchema,
        contact_number: optionalPhoneE164Schema,
        owner_name: optionalTrimmedString(160),
        owner_mobile: optionalPhoneE164Schema,
        address: optionalTrimmedString(500),
        website: optionalUrlSchema,
        google_maps_url: optionalUrlSchema,
        timezone: timezoneSchema.nullable().optional(),
        preferred_languages: z
          .array(z.enum(ALLOWED_LANGUAGES))
          .optional()
          .default([]),
      })
      .optional()
      .default({}),
    services: z.array(importedServiceSchema).max(200).default([]),
    faqs: z.array(importedFaqSchema).max(200).default([]),
    hours: z.array(importedHourSchema).max(7).default([]),
    holidays: z.array(importedHolidaySchema).max(100).default([]),
    agentConfig: z
      .object({
        greeting: optionalTrimmedString(600),
        preferredLanguage: z.enum(ALLOWED_LANGUAGES).nullable().optional(),
        speakingStyle: optionalTrimmedString(400),
        bookingInstructions: optionalTrimmedString(2000),
        policies: optionalTrimmedString(2000),
        additionalInfo: optionalTrimmedString(3000),
        extraRules: z
          .array(z.string().trim().min(1).max(400))
          .max(25)
          .default([]),
      })
      .optional()
      .default({}),
  }),
});
