import { getSarvamClient } from "../../config/sarvam.js";
import { supabase } from "../../config/supabase.js";
import { writeAuditLog } from "../../utils/audit.js";
import { compileAgentInstructions } from "../../utils/compileAgentInstructions.js";
import { HttpError } from "../../utils/httpError.js";
import { assertBusinessExists } from "../../utils/scope.js";
import {
  ALLOWED_LANGUAGES,
  isValidHttpUrl,
  isValidIanaTimezone,
  normalizeE164,
} from "../../utils/validation.js";
import { extractTextFromUploadedFile } from "./documentParser.js";
import { invalidateBusinessDemoCache } from "../voiceDemo/voiceDemo.service.js";

const MAX_EXTRACT_CHARS = 60000;

function cleanString(val, maxLen = 1000) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanTime(val) {
  if (typeof val !== "string") return null;
  const m = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(val.trim());
  if (!m) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

function sanitizeExtractedJson(raw) {
  const profileIn = raw?.businessProfile || {};
  const emailRaw = cleanString(profileIn.email, 200);
  const email =
    emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
      ? emailRaw.toLowerCase()
      : null;

  const websiteRaw = cleanString(profileIn.website, 400);
  const website = websiteRaw && isValidHttpUrl(websiteRaw) ? websiteRaw : null;

  const mapsRaw = cleanString(profileIn.google_maps_url, 500);
  const googleMapsUrl = mapsRaw && isValidHttpUrl(mapsRaw) ? mapsRaw : null;

  const tzRaw = cleanString(profileIn.timezone, 100);
  const timezone = tzRaw && isValidIanaTimezone(tzRaw) ? tzRaw : null;

  const langs = Array.isArray(profileIn.preferred_languages)
    ? [
        ...new Set(
          profileIn.preferred_languages.filter((l) =>
            ALLOWED_LANGUAGES.includes(l)
          )
        ),
      ]
    : [];

  const services = Array.isArray(raw?.services)
    ? raw.services
        .map((svc) => {
          const name = cleanString(svc?.name, 160);
          if (!name) return null;
          let price = null;
          if (
            svc?.price !== null &&
            svc?.price !== undefined &&
            svc?.price !== ""
          ) {
            const num = Number(svc.price);
            if (!Number.isNaN(num) && num >= 0) {
              price = num;
            }
          }
          return {
            name,
            category: cleanString(svc?.category, 100),
            description: cleanString(svc?.description, 1000),
            price,
            price_note: cleanString(svc?.price_note, 200),
            currency: cleanString(svc?.currency, 10) || "INR",
            is_active: true,
          };
        })
        .filter(Boolean)
    : [];

  const faqs = Array.isArray(raw?.faqs)
    ? raw.faqs
        .map((faq) => {
          const question = cleanString(faq?.question, 500);
          const answer = cleanString(faq?.answer, 2500);
          if (!question || !answer) return null;
          const lang = ALLOWED_LANGUAGES.includes(faq?.language)
            ? faq.language
            : "en";
          return {
            question,
            answer,
            language: lang,
            is_active: true,
          };
        })
        .filter(Boolean)
    : [];

  const seenDays = new Set();
  const hours = Array.isArray(raw?.hours)
    ? raw.hours
        .map((h) => {
          const day = Number(h?.day_of_week);
          if (!Number.isInteger(day) || day < 0 || day > 6 || seenDays.has(day)) {
            return null;
          }
          seenDays.add(day);
          const isClosed = Boolean(h?.is_closed);
          const opensAt = isClosed ? null : cleanTime(h?.opens_at);
          const closesAt = isClosed ? null : cleanTime(h?.closes_at);
          if (!isClosed && (!opensAt || !closesAt || opensAt >= closesAt)) {
            return null;
          }
          return {
            day_of_week: day,
            opens_at: opensAt,
            closes_at: closesAt,
            is_closed: isClosed,
          };
        })
        .filter(Boolean)
    : [];

  const holidays = Array.isArray(raw?.holidays)
    ? raw.holidays
        .map((h) => {
          const date = cleanString(h?.date, 20);
          const label = cleanString(h?.label, 160);
          if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) {
            return null;
          }
          return { date, label };
        })
        .filter(Boolean)
    : [];

  const cfgIn = raw?.agentConfig || {};
  const agentConfig = {
    greeting: cleanString(cfgIn.greeting, 600),
    preferredLanguage: ALLOWED_LANGUAGES.includes(cfgIn.preferredLanguage)
      ? cfgIn.preferredLanguage
      : null,
    speakingStyle: cleanString(cfgIn.speakingStyle, 400),
    bookingInstructions: cleanString(cfgIn.bookingInstructions, 2000),
    policies: cleanString(cfgIn.policies, 2000),
    additionalInfo: cleanString(cfgIn.additionalInfo, 3000),
    extraRules: Array.isArray(cfgIn.extraRules)
      ? cfgIn.extraRules
          .map((r) => cleanString(r, 400))
          .filter(Boolean)
          .slice(0, 25)
      : [],
  };

  return {
    businessProfile: {
      name: cleanString(profileIn.name, 200),
      category: cleanString(profileIn.category, 120),
      description: cleanString(profileIn.description, 2000),
      email,
      contact_number: normalizeE164(profileIn.contact_number || "", "IN"),
      owner_name: cleanString(profileIn.owner_name, 160),
      owner_mobile: normalizeE164(profileIn.owner_mobile || "", "IN"),
      address: cleanString(profileIn.address, 500),
      website,
      google_maps_url: googleMapsUrl,
      timezone,
      preferred_languages: langs,
    },
    services,
    faqs,
    hours,
    holidays,
    agentConfig,
  };
}

function parseJsonResponse(content) {
  if (!content || typeof content !== "string") {
    throw new HttpError(502, "SARVAM_INVALID_RESPONSE", "Empty extraction response from Sarvam AI.");
  }
  const stripped = content
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    throw new HttpError(
      502,
      "SARVAM_INVALID_RESPONSE",
      "Sarvam AI returned invalid JSON while extracting business details."
    );
  }
}

export async function extractBusinessKnowledge(businessId, { file, rawText }) {
  const business = await assertBusinessExists(businessId);

  let documentText = "";
  let sourceName = "pasted-text";

  if (file) {
    documentText = await extractTextFromUploadedFile(file);
    sourceName = file.originalname || "uploaded-file";
  } else if (typeof rawText === "string" && rawText.trim()) {
    documentText = rawText.trim();
  } else {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "Upload a client file (.pdf, .docx, .txt, .csv, .json, .md) or paste text."
    );
  }

  const truncated = documentText.length > MAX_EXTRACT_CHARS;
  const boundedText = documentText.slice(0, MAX_EXTRACT_CHARS);

  const sarvam = getSarvamClient();

  const systemPrompt = `You are a precise data-extraction assistant for Nightowls AI Receptionist.
Extract structured business onboarding information from the client's document into a single JSON object.
CRITICAL RULES:
1. Extract ONLY facts explicitly stated in the document. NEVER invent prices, phone numbers, addresses, or opening hours.
2. If a service price is not stated or says "varies"/"on request", set "price": null and put any note in "price_note".
3. Day of week mapping: 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday. Use 24-hour "HH:MM" strings for opens_at/closes_at.
4. Allowed language codes: "ta", "en", "ta-en", "hi", "te", "ml", "kn".
5. Return ONLY valid JSON matching this exact top-level shape:
{
  "businessProfile": {
    "name": string|null, "category": string|null, "description": string|null,
    "email": string|null, "contact_number": string|null,
    "owner_name": string|null, "owner_mobile": string|null,
    "address": string|null, "website": string|null, "google_maps_url": string|null,
    "timezone": string|null, "preferred_languages": string[]
  },
  "services": [{ "name": string, "category": string|null, "description": string|null, "price": number|null, "price_note": string|null, "currency": "INR" }],
  "faqs": [{ "question": string, "answer": string, "language": "en"|"ta"|"ta-en"|"hi"|"te"|"ml"|"kn" }],
  "hours": [{ "day_of_week": 0..6, "opens_at": "HH:MM"|null, "closes_at": "HH:MM"|null, "is_closed": boolean }],
  "holidays": [{ "date": "YYYY-MM-DD", "label": string }],
  "agentConfig": {
    "greeting": string|null, "preferredLanguage": string|null, "speakingStyle": string|null,
    "bookingInstructions": string|null, "policies": string|null, "additionalInfo": string|null,
    "extraRules": string[]
  }
}`;

  const response = await sarvam.chat.completions({
    model: "sarvam-105b",
    temperature: 0.1,
    reasoning_effort: "low",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Existing business name: ${business.name}\n\nClient document (${sourceName}):\n\n${boundedText}`,
      },
    ],
  });

  const rawJson = parseJsonResponse(response?.choices?.[0]?.message?.content);
  const sanitized = sanitizeExtractedJson(rawJson);

  return {
    sourceName,
    extractedChars: documentText.length,
    truncated,
    preview: sanitized,
  };
}

export async function applyBusinessKnowledge(businessId, payload, req) {
  const existingBusiness = await assertBusinessExists(businessId);
  const {
    applyProfile,
    replaceServices,
    replaceFaqs,
    applyHours,
    applyHolidays,
    applyAgentConfig,
    change_note,
    data: extracted,
  } = payload;

  let currentBusiness = existingBusiness;

  // 1. Update Business Profile
  if (applyProfile && extracted.businessProfile) {
    const bp = extracted.businessProfile;
    const patch = {};
    for (const key of [
      "name",
      "category",
      "description",
      "email",
      "contact_number",
      "owner_name",
      "owner_mobile",
      "address",
      "website",
      "google_maps_url",
      "timezone",
    ]) {
      if (bp[key] !== null && bp[key] !== undefined && bp[key] !== "") {
        patch[key] = bp[key];
      }
    }
    if (Array.isArray(bp.preferred_languages) && bp.preferred_languages.length > 0) {
      patch.preferred_languages = [...new Set(bp.preferred_languages)];
    }

    if (Object.keys(patch).length > 0) {
      const { data: updatedBiz, error: bizErr } = await supabase
        .from("businesses")
        .update(patch)
        .eq("id", businessId)
        .select("*")
        .single();
      if (bizErr) throw bizErr;
      currentBusiness = updatedBiz;
    }
  }

  // 2. Services
  let servicesAdded = 0;
  if (extracted.services.length > 0) {
    if (replaceServices) {
      const { error: delSvcErr } = await supabase
        .from("services")
        .delete()
        .eq("business_id", businessId);
      if (delSvcErr) throw delSvcErr;
    }

    const { data: existingSvcs } = await supabase
      .from("services")
      .select("sort_order")
      .eq("business_id", businessId);

    const startOrder = (existingSvcs || []).reduce(
      (max, r) => Math.max(max, r.sort_order || 0),
      0
    );

    const rows = extracted.services.map((svc, idx) => ({
      business_id: businessId,
      name: svc.name,
      category: svc.category ?? null,
      description: svc.description ?? null,
      price: svc.price ?? null,
      price_note: svc.price_note ?? null,
      currency: svc.currency || "INR",
      is_active: svc.is_active !== false,
      sort_order: startOrder + idx + 1,
    }));

    const { error: insSvcErr } = await supabase.from("services").insert(rows);
    if (insSvcErr) throw insSvcErr;
    servicesAdded = rows.length;
  }

  // 3. FAQs
  let faqsAdded = 0;
  if (extracted.faqs.length > 0) {
    if (replaceFaqs) {
      const { error: delFaqErr } = await supabase
        .from("faqs")
        .delete()
        .eq("business_id", businessId);
      if (delFaqErr) throw delFaqErr;
    }

    const { data: existingFaqs } = await supabase
      .from("faqs")
      .select("sort_order")
      .eq("business_id", businessId);

    const startOrder = (existingFaqs || []).reduce(
      (max, r) => Math.max(max, r.sort_order || 0),
      0
    );

    const rows = extracted.faqs.map((faq, idx) => ({
      business_id: businessId,
      question: faq.question,
      answer: faq.answer,
      language: faq.language || "en",
      is_active: faq.is_active !== false,
      sort_order: startOrder + idx + 1,
    }));

    const { error: insFaqErr } = await supabase.from("faqs").insert(rows);
    if (insFaqErr) throw insFaqErr;
    faqsAdded = rows.length;
  }

  // 4. Business hours (merge extracted days with existing/default 7-day schedule)
  let hoursUpdated = 0;
  if (applyHours && extracted.hours.length > 0) {
    const { data: currentHours } = await supabase
      .from("business_hours")
      .select("*")
      .eq("business_id", businessId);

    const existingByDay = new Map(
      (currentHours || []).map((r) => [r.day_of_week, r])
    );
    const importedByDay = new Map(
      extracted.hours.map((r) => [r.day_of_week, r])
    );

    const fullWeek = Array.from({ length: 7 }, (_, day) => {
      const imp = importedByDay.get(day);
      if (imp) {
        return {
          business_id: businessId,
          day_of_week: day,
          opens_at: imp.is_closed ? null : imp.opens_at,
          closes_at: imp.is_closed ? null : imp.closes_at,
          is_closed: imp.is_closed,
        };
      }
      const prev = existingByDay.get(day);
      if (prev) {
        return {
          business_id: businessId,
          day_of_week: day,
          opens_at: prev.is_closed ? null : prev.opens_at,
          closes_at: prev.is_closed ? null : prev.closes_at,
          is_closed: Boolean(prev.is_closed),
        };
      }
      return {
        business_id: businessId,
        day_of_week: day,
        opens_at: day === 0 ? null : "09:30",
        closes_at: day === 0 ? null : "19:30",
        is_closed: day === 0,
      };
    });

    const { error: hrsErr } = await supabase
      .from("business_hours")
      .upsert(fullWeek, { onConflict: "business_id,day_of_week" });
    if (hrsErr) throw hrsErr;
    hoursUpdated = extracted.hours.length;
  }

  // 5. Holidays
  let holidaysAdded = 0;
  if (applyHolidays && extracted.holidays.length > 0) {
    const { data: existingHolidays } = await supabase
      .from("business_holidays")
      .select("date")
      .eq("business_id", businessId);

    const existingDates = new Set(
      (existingHolidays || []).map((h) => String(h.date))
    );
    const newHolidays = extracted.holidays
      .filter((h) => !existingDates.has(h.date))
      .map((h) => ({
        business_id: businessId,
        date: h.date,
        label: h.label,
      }));

    if (newHolidays.length > 0) {
      const { error: holErr } = await supabase
        .from("business_holidays")
        .insert(newHolidays);
      if (holErr) throw holErr;
      holidaysAdded = newHolidays.length;
    }
  }

  // 6. Agent & Versioned Config
  let agentId = null;
  let configVersion = null;
  let instructionsPreview = null;

  if (applyAgentConfig) {
    const { data: agents } = await supabase
      .from("ai_agents")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: true });

    let primaryAgent = agents?.[0] || null;
    if (!primaryAgent) {
      const { data: createdAgent, error: agentErr } = await supabase
        .from("ai_agents")
        .insert({
          business_id: businessId,
          name: `${currentBusiness.name} Receptionist`,
          voice_provider: "sarvam",
          status: "draft",
          deployment_status: "not_deployed",
        })
        .select("*")
        .single();
      if (agentErr) throw agentErr;
      primaryAgent = createdAgent;
    }

    agentId = primaryAgent.id;

    const { data: activeCfgRow } = await supabase
      .from("agent_configs")
      .select("*")
      .eq("agent_id", primaryAgent.id)
      .eq("is_active", true)
      .maybeSingle();

    const baseCfg = activeCfgRow?.config || {
      general: {
        agentName: primaryAgent.name,
        businessName: currentBusiness.name,
        businessDescription: currentBusiness.description || "",
        greeting: `Hello! Thank you for calling ${currentBusiness.name}. How may I help you today?`,
        preferredLanguage: currentBusiness.preferred_languages?.[0] || "ta-en",
        voice: "priya",
        speakingStyle: "Warm, polite, and concise",
        timezone: currentBusiness.timezone || "Asia/Kolkata",
      },
      conversation: {
        welcomeMessage: `Welcome to ${currentBusiness.name}.`,
        selfIdentification: `I am the AI receptionist for ${currentBusiness.name}.`,
        answerStyle: "Clear, polite, and direct.",
        unknownQuestionHandling:
          "Politely explain that a team member will follow up.",
        complaintHandling:
          "Apologise sincerely, note details, and escalate to the owner.",
        followUpQuestions: "Ask brief clarifying questions to capture the enquiry.",
        customerDetailCapture:
          "Ask for caller name, phone number, and service enquiry.",
        closingStyle: "Thank the caller politely and confirm next steps.",
      },
      knowledge: {
        bookingInstructions: "",
        policies: "",
        additionalInfo: "",
      },
      safety: {
        escalateUnresolved: true,
        escalateComplaints: true,
        extraRules: [],
      },
    };

    const ac = extracted.agentConfig || {};
    const mergedConfig = {
      general: {
        ...baseCfg.general,
        businessName: currentBusiness.name,
        businessDescription:
          currentBusiness.description || baseCfg.general.businessDescription || "",
        greeting: ac.greeting || baseCfg.general.greeting,
        preferredLanguage:
          ac.preferredLanguage ||
          currentBusiness.preferred_languages?.[0] ||
          baseCfg.general.preferredLanguage,
        speakingStyle: ac.speakingStyle || baseCfg.general.speakingStyle,
        timezone: currentBusiness.timezone || baseCfg.general.timezone,
      },
      conversation: { ...baseCfg.conversation },
      knowledge: {
        bookingInstructions:
          ac.bookingInstructions || baseCfg.knowledge.bookingInstructions || "",
        policies: ac.policies || baseCfg.knowledge.policies || "",
        additionalInfo:
          ac.additionalInfo || baseCfg.knowledge.additionalInfo || "",
      },
      safety: {
        escalateUnresolved: baseCfg.safety?.escalateUnresolved !== false,
        escalateComplaints: baseCfg.safety?.escalateComplaints !== false,
        extraRules:
          Array.isArray(ac.extraRules) && ac.extraRules.length > 0
            ? ac.extraRules
            : baseCfg.safety?.extraRules || [],
      },
    };

    const { data: savedCfg, error: rpcErr } = await supabase.rpc(
      "save_agent_config_version",
      {
        p_agent_id: primaryAgent.id,
        p_config: mergedConfig,
        p_note: change_note,
        p_user: req.user?.id || null,
      }
    );
    if (rpcErr) throw rpcErr;
    const savedRow = Array.isArray(savedCfg) ? savedCfg[0] : savedCfg;
    configVersion = savedRow?.version || null;

    const [svcRes, faqRes, hrsRes, holRes] = await Promise.all([
      supabase
        .from("services")
        .select("*")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("faqs")
        .select("*")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("business_hours")
        .select("*")
        .eq("business_id", businessId)
        .order("day_of_week", { ascending: true }),
      supabase
        .from("business_holidays")
        .select("*")
        .eq("business_id", businessId)
        .order("date", { ascending: true }),
    ]);

    instructionsPreview = compileAgentInstructions(
      currentBusiness,
      mergedConfig,
      svcRes.data || [],
      faqRes.data || [],
      hrsRes.data || [],
      holRes.data || []
    );
  }

  await writeAuditLog({
    req,
    action: "business.knowledge_imported",
    entityType: "business",
    entityId: businessId,
    businessId,
    before: existingBusiness,
    after: {
      servicesAdded,
      faqsAdded,
      hoursUpdated,
      holidaysAdded,
      configVersion,
    },
  });

  invalidateBusinessDemoCache(businessId);

  return {
    business: currentBusiness,
    agentId,
    configVersion,
    instructionsPreview,
    counts: {
      servicesAdded,
      faqsAdded,
      hoursUpdated,
      holidaysAdded,
    },
  };
}
