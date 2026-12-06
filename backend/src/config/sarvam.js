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

const LEGACY_SPEAKER_MAP = {
  meera: "priya",
  pavithra: "kavitha",
  maitreyi: "shruti",
  arvind: "aditya",
  amol: "rahul",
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

export function resolveBulbulSpeaker(speaker) {
  const normalized = String(speaker || "").trim().toLowerCase();
  if (BULBUL_V3_SPEAKERS.has(normalized)) {
    return normalized;
  }
  if (LEGACY_SPEAKER_MAP[normalized]) {
    return LEGACY_SPEAKER_MAP[normalized];
  }
  return "priya";
}

export function resolveTtsLanguageCode(lang) {
  if (!lang) return "ta-IN";
  return LANGUAGE_TO_BCP47[lang] || LANGUAGE_TO_BCP47[String(lang).toLowerCase()] || "en-IN";
}
