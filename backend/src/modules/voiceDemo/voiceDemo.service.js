import {
  getSarvamClient,
  resolveBulbulSpeaker,
  resolveTtsLanguageCode,
} from "../../config/sarvam.js";
import { supabase } from "../../config/supabase.js";
import { compileAgentInstructions } from "../../utils/compileAgentInstructions.js";
import { HttpError } from "../../utils/httpError.js";
import { assertBusinessExists } from "../../utils/scope.js";
import { assertAgentExists } from "../agents/agent.service.js";

function cleanTextForSpeech(text) {
  if (!text) return "";
  return String(text)
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2400);
}

function buildKeyterms(business, services) {
  const terms = [];
  if (business?.name) {
    terms.push(business.name.trim().slice(0, 64));
  }
  for (const svc of services || []) {
    if (svc?.name && terms.length < 40) {
      const cleaned = svc.name.replace(/\[SAMPLE\]/gi, "").trim();
      if (cleaned) {
        terms.push(cleaned.slice(0, 64));
      }
    }
  }
  return [...new Set(terms)].filter(Boolean);
}

async function loadAgentVoiceContext(agentId) {
  const agent = await assertAgentExists(agentId);
  const business = await assertBusinessExists(agent.business_id);

  const [configRes, servicesRes, faqsRes, hoursRes, holidaysRes] =
    await Promise.all([
      supabase
        .from("agent_configs")
        .select("*")
        .eq("agent_id", agentId)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("services")
        .select("*")
        .eq("business_id", agent.business_id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("faqs")
        .select("*")
        .eq("business_id", agent.business_id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("business_hours")
        .select("*")
        .eq("business_id", agent.business_id)
        .order("day_of_week", { ascending: true }),
      supabase
        .from("business_holidays")
        .select("*")
        .eq("business_id", agent.business_id)
        .order("date", { ascending: true }),
    ]);

  if (configRes.error) throw configRes.error;
  if (servicesRes.error) throw servicesRes.error;
  if (faqsRes.error) throw faqsRes.error;
  if (hoursRes.error) throw hoursRes.error;
  if (holidaysRes.error) throw holidaysRes.error;

  if (!configRes.data) {
    throw new HttpError(
      409,
      "NO_ACTIVE_CONFIG",
      "No active AI configuration found. Save a configuration version or import client details first."
    );
  }

  const services = servicesRes.data || [];
  const faqs = faqsRes.data || [];
  const hours = hoursRes.data || [];
  const holidays = holidaysRes.data || [];

  const compiledBase = compileAgentInstructions(
    business,
    configRes.data.config,
    services,
    faqs,
    hours,
    holidays
  );

  const voiceSystemPrompt = `${compiledBase}

# Live Phone Call Delivery Rules
- You are speaking live on a phone call with a caller. Keep replies concise, warm, and natural (1 to 3 short spoken sentences unless the caller asks for a detailed list).
- NEVER output markdown formatting (no asterisks, bullet symbols, hash headings, or backticks) because your response is read aloud by Text-to-Speech.
- Answer strictly using the verified business profile, services, pricing, FAQs, opening hours, holidays, and policies above.`;

  return {
    agent,
    business,
    activeConfig: configRes.data,
    voiceSystemPrompt,
    keyterms: buildKeyterms(business, services),
    knowledgeStats: {
      servicesCount: services.length,
      faqsCount: faqs.length,
      hoursCount: hours.length,
      holidaysCount: holidays.length,
    },
  };
}

function chooseReplyTtsLanguage(detectedLanguage, configuredLang, replyText) {
  if (
    detectedLanguage &&
    ["ta-IN", "en-IN", "hi-IN", "te-IN", "ml-IN", "kn-IN"].includes(
      detectedLanguage
    )
  ) {
    // If the reply is purely ASCII English, en-IN gives cleaner pronunciation.
    if (/^[\x00-\x7F]+$/.test(replyText) && detectedLanguage === "en-IN") {
      return "en-IN";
    }
    return detectedLanguage;
  }
  if (/^[\x00-\x7F]+$/.test(replyText)) {
    return configuredLang === "ta-IN" ? "ta-IN" : "en-IN";
  }
  return configuredLang;
}

export async function startVoiceDemo(agentId, options = {}) {
  const ctx = await loadAgentVoiceContext(agentId);
  const sarvam = getSarvamClient();
  const cfg = ctx.activeConfig.config || {};

  const configuredTtsLang =
    options.languageCode && options.languageCode !== "unknown"
      ? options.languageCode
      : resolveTtsLanguageCode(cfg.general?.preferredLanguage);
  const speaker = resolveBulbulSpeaker(options.speaker || cfg.general?.voice);

  const greetingText = cleanTextForSpeech(
    cfg.general?.greeting ||
      cfg.conversation?.welcomeMessage ||
      `Hello! Thank you for calling ${ctx.business.name}. How may I help you today?`
  );

  const ttsRes = await sarvam.textToSpeech.convert({
    text: greetingText,
    language_code: configuredTtsLang,
    speaker,
    model: "bulbul:v3",
    output_audio_codec: "mp3",
    enable_preprocessing: true,
  });

  return {
    agentId: ctx.agent.id,
    businessId: ctx.business.id,
    businessName: ctx.business.name,
    agentName: cfg.general?.agentName || ctx.agent.name,
    configVersion: ctx.activeConfig.version,
    preferredLanguage: configuredTtsLang,
    speaker,
    greetingText,
    audioBase64: ttsRes?.audios?.[0] || null,
    audioMimeType: "audio/mpeg",
    knowledgeStats: ctx.knowledgeStats,
  };
}

export async function processVoiceDemoTurn(
  agentId,
  { file, text, history = [], languageCode = "unknown", speaker }
) {
  const totalStart = Date.now();
  const ctx = await loadAgentVoiceContext(agentId);
  const sarvam = getSarvamClient();
  const cfg = ctx.activeConfig.config || {};

  const defaultTtsLang =
    languageCode !== "unknown"
      ? languageCode
      : resolveTtsLanguageCode(cfg.general?.preferredLanguage);
  const resolvedSpeaker = resolveBulbulSpeaker(speaker || cfg.general?.voice);

  let callerText = typeof text === "string" ? text.trim() : "";
  let detectedLanguage = languageCode !== "unknown" ? languageCode : null;
  let sttMs = 0;

  if (file && file.buffer) {
    const sttStart = Date.now();
    const sttParams = {
      file: {
        data: file.buffer,
        filename: file.originalname || "caller.webm",
        contentType: file.mimetype || "audio/webm",
      },
      model: "saaras:v4",
      mode: "codemix",
      language_code: languageCode || "unknown",
    };
    if (ctx.keyterms.length > 0) {
      sttParams.keyterms = ctx.keyterms;
    }

    const sttRes = await sarvam.speechToText.transcribe(sttParams);
    sttMs = Date.now() - sttStart;
    callerText = String(sttRes?.transcript || "").trim();
    detectedLanguage = sttRes?.language_code || detectedLanguage;
  }

  if (!callerText) {
    const fallbackReply =
      "Sorry, I could not hear that clearly. Could you please repeat your question?";
    const ttsStart = Date.now();
    const ttsRes = await sarvam.textToSpeech.convert({
      text: fallbackReply,
      language_code: defaultTtsLang,
      speaker: resolvedSpeaker,
      model: "bulbul:v3",
      output_audio_codec: "mp3",
      enable_preprocessing: true,
    });
    const ttsMs = Date.now() - ttsStart;

    return {
      callerText: "",
      detectedLanguage,
      replyText: fallbackReply,
      audioBase64: ttsRes?.audios?.[0] || null,
      audioMimeType: "audio/mpeg",
      timingsMs: {
        stt: sttMs,
        llm: 0,
        tts: ttsMs,
        total: Date.now() - totalStart,
      },
    };
  }

  const recentHistory = history.slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const llmStart = Date.now();
  const chatRes = await sarvam.chat.completions({
    model: "sarvam-105b-conversations",
    temperature: 0.35,
    max_tokens: 280,
    messages: [
      { role: "system", content: ctx.voiceSystemPrompt },
      ...recentHistory,
      { role: "user", content: callerText },
    ],
  });
  const llmMs = Date.now() - llmStart;

  const rawReply =
    chatRes?.choices?.[0]?.message?.content ||
    "I am sorry, could you please repeat that?";
  const replyText = cleanTextForSpeech(rawReply);

  const ttsLang = chooseReplyTtsLanguage(
    detectedLanguage,
    defaultTtsLang,
    replyText
  );

  const ttsStart = Date.now();
  const ttsRes = await sarvam.textToSpeech.convert({
    text: replyText,
    language_code: ttsLang,
    speaker: resolvedSpeaker,
    model: "bulbul:v3",
    output_audio_codec: "mp3",
    enable_preprocessing: true,
  });
  const ttsMs = Date.now() - ttsStart;

  return {
    callerText,
    detectedLanguage,
    replyLanguage: ttsLang,
    speaker: resolvedSpeaker,
    replyText,
    audioBase64: ttsRes?.audios?.[0] || null,
    audioMimeType: "audio/mpeg",
    timingsMs: {
      stt: sttMs,
      llm: llmMs,
      tts: ttsMs,
      total: Date.now() - totalStart,
    },
  };
}
