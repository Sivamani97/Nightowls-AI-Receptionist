import { z } from "zod";
import {
  ALLOWED_LANGUAGES,
  timezoneSchema,
  uuidParamSchema,
} from "../../utils/validation.js";

export const agentConfigParamsSchema = z.object({
  agentId: uuidParamSchema,
});

export const agentConfigVersionParamsSchema = z.object({
  agentId: uuidParamSchema,
  version: z.coerce.number().int().positive("Version must be a positive integer."),
});

const textField = (max = 1000) =>
  z.string().trim().max(max).default("");

export const agentConfigObjectSchema = z.object({
  general: z.object({
    agentName: z.string().trim().min(1, "Agent display name is required.").max(120),
    businessName: z.string().trim().min(1, "Business name is required.").max(200),
    businessDescription: textField(2000),
    greeting: z.string().trim().min(1, "Greeting is required.").max(600),
    preferredLanguage: z.enum(ALLOWED_LANGUAGES),
    voice: z.string().trim().min(1, "Voice selection is required.").max(80),
    speakingStyle: textField(400),
    timezone: timezoneSchema,
  }),
  conversation: z.object({
    welcomeMessage: textField(600),
    selfIdentification: textField(600),
    answerStyle: textField(600),
    unknownQuestionHandling: textField(800),
    complaintHandling: textField(800),
    followUpQuestions: textField(800),
    customerDetailCapture: textField(800),
    closingStyle: textField(600),
  }),
  knowledge: z.object({
    bookingInstructions: textField(2000),
    policies: textField(2000),
    additionalInfo: textField(3000),
  }),
  safety: z.object({
    escalateUnresolved: z.boolean().default(true),
    escalateComplaints: z.boolean().default(true),
    extraRules: z
      .array(z.string().trim().min(1, "Extra rule cannot be empty.").max(400))
      .max(25)
      .default([]),
  }),
});

export const saveAgentConfigBodySchema = z.object({
  config: agentConfigObjectSchema,
  change_note: z
    .string()
    .trim()
    .min(1, "Change note is required when saving a new configuration version.")
    .max(300),
});
