import { SarvamAIClient } from "sarvamai";
import { env } from "./environment.js";
import { HttpError } from "../utils/httpError.js";

let cachedClient = null;
let cachedKey = "";

const BULBUL_V3_SPEAKERS = new Set([
  "shubh",
  "aditya",
  "ritu",
  "priya",
  "neha",
  "rahul",
  "pooja",
  "rohan",
  "simran",
  "kavya",
  "amit",
  "dev",
  "ishita",
  "shreya",
  "ratan",
  "varun",
  "manan",
  "sumit",
  "roopa",
  "kabir",
  "aayan",
  "ashutosh",
  "advait",
  "anand",
  "tanya",
  "tarun",
  "sunny",
  "mani",
  "gokul",
  "vijay",
  "shruti",
  "suhani",
  "mohit",
  "kavitha",
  "rehan",
  "soham",
  "rupali",
]);

const BULBUL_V4_SPEAKERS = new Set([
  "simran_en_customer",
  "ishita_en_customer",
  "neha_en_customer",
  "shalini_en_customer",
  "simran_en_conversation",
  "simran_enhi_customer",
  "ishita_enhi_customer",
  "shalini_enhi_customer",
  "gokul_ta_narration",
  "vijay_ta_narration",
  "aravind_ta_ads",
  "aravind_ta_suspense",
  "kavitha_te_conversation",
  "pooja_te_conversation",
  "chaitra_kn_conversation",
  "chetan_kn_conversation",
]);

const LEGACY_SPEAKER_MAP = {
  meera: { model: "bulbul:v4-flash", speaker: "simran_en_customer" },
  pavithra: { model: "bulbul:v3", speaker: "kavitha" },
  maitreyi: { model: "bulbul:v4-flash", speaker: "ishita_en_customer" },
  arvind: { model: "bulbul:v4-flash", speaker: "gokul_ta_narration" },
  amol: { model: "bulbul:v4-flash", speaker: "vijay_ta_narration" },
};

const LANGUAGE_TO_BCP47 = {
  ta: "ta-IN",
  "ta-en": "ta-IN",
  en: "en-IN",
  hi: "hi-IN",
  te: "te-IN",
  ml: "ml-IN",
  kn: "kn-IN",
  "ta-IN": "ta-IN",
  "en-IN": "en-IN",
  "hi-IN": "hi-IN",
  "te-IN": "te-IN",
  "ml-IN": "ml-IN",
  "kn-IN": "kn-IN",
};

export function getSarvamClient() {
  if (!env.sarvamApiKey) {
    throw new HttpError(
      503,
      "SARVAM_NOT_CONFIGURED",
      "SARVAM_API_KEY is not configured on the backend."
    );
  }

  if (!cachedClient || cachedKey !== env.sarvamApiKey) {
    cachedClient = new SarvamAIClient({
      apiSubscriptionKey: env.sarvamApiKey,
    });
    cachedKey = env.sarvamApiKey;
  }

  return cachedClient;
}

export function resolveTtsConfig(speakerChoice) {
  const normalized = String(speakerChoice || "").trim().toLowerCase();
  if (BULBUL_V4_SPEAKERS.has(normalized)) {
    return { model: "bulbul:v4-flash", speaker: normalized };
  }
  if (BULBUL_V3_SPEAKERS.has(normalized)) {
    return { model: "bulbul:v3", speaker: normalized };
  }
  if (LEGACY_SPEAKER_MAP[normalized]) {
    return LEGACY_SPEAKER_MAP[normalized];
  }
  return { model: "bulbul:v4-flash", speaker: "simran_en_customer" };
}

export function resolveBulbulSpeaker(speaker) {
  return resolveTtsConfig(speaker).speaker;
}

export function resolveTtsLanguageCode(lang) {
  if (!lang) return "ta-IN";
  return (
    LANGUAGE_TO_BCP47[lang] ||
    LANGUAGE_TO_BCP47[String(lang).toLowerCase()] ||
    "en-IN"
  );
}
