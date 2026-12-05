import { z } from "zod";
import { uuidParamSchema } from "../../utils/validation.js";

export const businessHoursParamsSchema = z.object({
  businessId: uuidParamSchema,
});

export const scopedHolidayParamsSchema = z.object({
  businessId: uuidParamSchema,
  id: uuidParamSchema,
});

export const holidayIdParamsSchema = z.object({
  id: uuidParamSchema,
});

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const dayScheduleSchema = z
  .object({
    day_of_week: z.coerce.number().int().min(0).max(6),
    opens_at: z.string().trim().regex(timeRegex, "Invalid opens_at time (HH:MM).").nullable().optional(),
    closes_at: z.string().trim().regex(timeRegex, "Invalid closes_at time (HH:MM).").nullable().optional(),
    is_closed: z.boolean().default(false),
  })
  .superRefine((day, ctx) => {
    if (!day.is_closed) {
      if (!day.opens_at || !day.closes_at) {
        ctx.addIssue({
          code: "custom",
          message: "opens_at and closes_at are required when the business is open.",
        });
        return;
      }
      if (day.opens_at.slice(0, 5) >= day.closes_at.slice(0, 5)) {
        ctx.addIssue({
          code: "custom",
          message: "opens_at must be earlier than closes_at.",
        });
      }
    }
  });

export const replaceBusinessHoursBodySchema = z.object({
  hours: z
    .array(dayScheduleSchema)
    .length(7, "A complete 7-day schedule (days 0 through 6) is required.")
    .superRefine((items, ctx) => {
      const seen = new Set(items.map((i) => i.day_of_week));
      if (seen.size !== 7) {
        ctx.addIssue({
          code: "custom",
          message: "Schedule must include each day_of_week (0-6) exactly once.",
        });
      }
    }),
});

export const createHolidayBodySchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format."),
  label: z.string().trim().min(1, "Holiday label is required.").max(160),
});
