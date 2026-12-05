import { z } from "zod";
import { uuidParamSchema } from "../../utils/validation.js";

export const businessAgentParamsSchema = z.object({
  businessId: uuidParamSchema,
});

export const scopedAgentParamsSchema = z.object({
  businessId: uuidParamSchema,
  agentId: uuidParamSchema,
});

export const agentIdParamsSchema = z.object({
  agentId: uuidParamSchema,
});

export const createAgentBodySchema = z.object({
  name: z.string().trim().min(1, "Agent name is required.").max(120),
  voice_provider: z.string().trim().min(1).max(40).default("sarvam"),
});

export const updateAgentBodySchema = z
  .object({
    name: z.string().trim().min(1, "Agent name cannot be empty.").max(120).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided for update.",
  });
