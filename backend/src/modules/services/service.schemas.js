import { z } from "zod";
import { optionalTrimmedString, uuidParamSchema } from "../../utils/validation.js";

export const businessServiceParamsSchema = z.object({
  businessId: uuidParamSchema,
});

export const scopedServiceParamsSchema = z.object({
  businessId: uuidParamSchema,
  id: uuidParamSchema,
});

export const serviceIdParamsSchema = z.object({
  id: uuidParamSchema,
});

const optionalPriceSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    return Number(val);
  },
  z
    .number({ error: "Price must be a valid number." })
    .nonnegative("Price cannot be negative.")
    .max(100000000)
    .nullable()
    .optional()
);

export const createServiceBodySchema = z.object({
  name: z.string().trim().min(1, "Service name is required.").max(160),
  description: optionalTrimmedString(1000),
  price: optionalPriceSchema,
  price_note: optionalTrimmedString(200),
  currency: z.string().trim().min(1).max(10).default("INR"),
  category: optionalTrimmedString(100),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(100000).default(0),
});

export const updateServiceBodySchema = createServiceBodySchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided for update.",
  });
