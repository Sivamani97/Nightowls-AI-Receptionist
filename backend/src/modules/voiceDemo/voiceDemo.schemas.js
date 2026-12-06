import { z } from "zod";
import { uuidParamSchema } from "../../utils/validation.js";

export const agentDemoParamsSchema = z.object({
  agentId: uuidParamSchema,
});

export const ALLOWED_DEMO_LANG_CODES = [
  "unknown",
  "ta-en",
  "ta-IN",
  "en-IN",
  "hi-IN",
  "te-IN",
  "ml-IN",
  "kn-IN",
];

export const startDemoBodySchema = z.object({
  languageCode: z.enum(ALLOWED_DEMO_LANG_CODES).optional(),
  speaker: z.string().trim().max(60).optional(),
});

const historyItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2000),
});

export const turnDemoBodySchema = z.object({
  text: z.string().trim().max(2000).optional(),
  languageCode: z.enum(ALLOWED_DEMO_LANG_CODES).optional().default("ta-en"),
  speaker: z.string().trim().max(60).optional(),
  history: z
    .preprocess((val) => {
      if (typeof val === "string") {
        if (!val.trim()) return [];
        try {
          return JSON.parse(val);
        } catch {
          return val;
        }
      }
      return val;
    }, z.array(historyItemSchema).max(24))
    .optional()
    .default([]),
});
