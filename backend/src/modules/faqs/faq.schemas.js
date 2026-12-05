import { z } from "zod";
import { ALLOWED_LANGUAGES, uuidParamSchema } from "../../utils/validation.js";

export const businessFaqParamsSchema = z.object({
  businessId: uuidParamSchema,
});

export const scopedFaqParamsSchema = z.object({
  businessId: uuidParamSchema,
  id: uuidParamSchema,
});

export const faqIdParamsSchema = z.object({
  id: uuidParamSchema,
});

export const createFaqBodySchema = z.object({
  question: z.string().trim().min(1, "Question is required.").max(500),
  answer: z.string().trim().min(1, "Answer is required.").max(2500),
  language: z.enum(ALLOWED_LANGUAGES).default("en"),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(100000).default(0),
});

export const updateFaqBodySchema = createFaqBodySchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided for update.",
  });
