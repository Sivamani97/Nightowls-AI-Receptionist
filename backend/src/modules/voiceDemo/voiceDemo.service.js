import {
  getSarvamClient,
  resolveTtsConfig,
  resolveTtsLanguageCode,
} from "../../config/sarvam.js";
import { supabase } from "../../config/supabase.js";
import { compileAgentInstructions } from "../../utils/compileAgentInstructions.js";
import { HttpError } from "../../utils/httpError.js";
import { assertBusinessExists } from "../../utils/scope.js";
import { assertAgentExists } from "../agents/agent.service.js";

const CONTEXT_CACHE_TTL_MS = 3 * 60 * 1000;
const contextCache = new Map();

export function invalidateAgentDemoCache(agentId) {
  if (agentId) {
    contextCache.delete(agentId);
  }
}

export function invalidateBusinessDemoCache(businessId) {
  if (!businessId) return;
  for (const [agentId, entry] of contextCache.entries()) {
    if (entry?.value?.business?.id === businessId) {
      contextCache.delete(agentId);
    }
  }
}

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

async function loadAgentVoiceContext(agentId, { bypassCache = false } = {}) {
  const cached = contextCache.get(agentId);
  if (
    !bypassCache &&
    cached &&
    Date.now() - cached.loadedAt < CONTEXT_CACHE_TTL_MS
  ) {
    return cached.value;
  }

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

# Live Phone Call Delivery & Tanglish Rules
- You are speaking live on a phone call with a caller. Sound warm, natural, polite, and human.
- Keep every reply concise (1 to 2 short spoken sentences unless the caller asks for a full list).
- NEVER output markdown formatting (no asterisks, bullet symbols, hash headings, or emojis) because your response is read aloud by Text-to-Speech.
- CRITICAL FOR TAMIL & TANGLISH PRONUNCIATION: Whenever you reply in Tamil or Tamil-English code-mixed (Tanglish), write ALL Tamil words and Tamil suffixes in Tamil script (தமிழ்), and keep English brand/product/service names and numbers in English script (for example: "வணக்கம்! Teak Sofa Set விலை 45,000 ரூபாய். உங்களுக்கு showroom visit book பண்ணலாமா?"). NEVER write Tamil words in Romanized English letters like "ungalukku", "epdi", "irukku", or "sollunga".
- If the caller speaks pure English, reply naturally in clear Indian English.
- Answer strictly using the verified business profile, services, pricing, FAQs, opening hours, holidays, and policies above.`;

  const value = {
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

  contextCache.set(agentId, { loadedAt: Date.now(), value });
  return value;
}

function resolveSttLanguageCode(languageCode) {
  if (!languageCode || languageCode === "unknown") return "unknown";
  if (languageCode === "ta-en") return "ta-IN";
  return languageCode;
}

function chooseReplyTtsLanguage(detectedLanguage, configuredLang, replyText) {
  if (/[\u0B80-\u0BFF]/.test(replyText)) return "ta-IN";
  if (/[\u0900-\u097F]/.test(replyText)) return "hi-IN";
  if (/[\u0C00-\u0C7F]/.test(replyText)) return "te-IN";
  if (/[\u0D00-\u0D7F]/.test(replyText)) return "ml-IN";
  if (/[\u0C80-\u0CFF]/.test(replyText)) return "kn-IN";

  if (detectedLanguage === "en-IN" || configuredLang === "en-IN") {
    return "en-IN";
  }
  return configuredLang || "en-IN";
}

async function synthesizeSpeechChunk(sarvam, { text, languageCode, ttsConfig }) {
  const ttsRes = await sarvam.textToSpeech.convert({
    text,
    language_code: languageCode,
    speaker: ttsConfig.speaker,
    model: ttsConfig.model,
    output_audio_codec: "mp3",
    speech_sample_rate: 16000,
    pace: 1.02,
    temperature: 0.5,
    enable_preprocessing: true,
  });
  return ttsRes?.audios?.[0] || null;
}

function splitReadySentences(buffer) {
  const ready = [];
  let remaining = buffer;

  // Split after sentence-ending punctuation followed by whitespace (avoiding short abbreviations like Rs. or Dr.)
  while (true) {
    const match = /([.?!।]\s+|\n+)/.exec(remaining);
    if (!match) break;
    const cutIdx = match.index + match[0].length;
    const candidate = remaining.slice(0, cutIdx).trim();
    if (candidate.length < 18 && remaining.length > cutIdx) {
      // Wait for more text so abbreviations like "Rs. 500" or "Dr. Kumar" don't split early.
      const nextMatch = /([.?!।]\s+|\n+)/.exec(remaining.slice(cutIdx));
      if (!nextMatch) break;
      const extendedCut = cutIdx + nextMatch.index + nextMatch[0].length;
      const extended = remaining.slice(0, extendedCut).trim();
      if (extended.length >= 18) {
        ready.push(extended);
        remaining = remaining.slice(extendedCut);
        continue;
      }
      break;
    }
    if (candidate) {
      ready.push(candidate);
    }
    remaining = remaining.slice(cutIdx);
  }

  return { ready, remaining };
}

export async function startVoiceDemo(agentId, options = {}) {
  // Always refresh cache on call start so latest edits are picked up immediately.
  const ctx = await loadAgentVoiceContext(agentId, { bypassCache: true });
  const sarvam = getSarvamClient();
  const cfg = ctx.activeConfig.config || {};

  const configuredTtsLang =
    options.languageCode && options.languageCode !== "unknown"
      ? resolveTtsLanguageCode(options.languageCode)
      : resolveTtsLanguageCode(cfg.general?.preferredLanguage);
  const ttsConfig = resolveTtsConfig(options.speaker || cfg.general?.voice);

  const greetingText = cleanTextForSpeech(
    cfg.general?.greeting ||
      cfg.conversation?.welcomeMessage ||
      `Hello! Thank you for calling ${ctx.business.name}. How may I help you today?`
  );

  const greetingLang = chooseReplyTtsLanguage(
    null,
    configuredTtsLang,
    greetingText
  );

  const audioBase64 = await synthesizeSpeechChunk(sarvam, {
    text: greetingText,
    languageCode: greetingLang,
    ttsConfig,
  });

  return {
    agentId: ctx.agent.id,
    businessId: ctx.business.id,
    businessName: ctx.business.name,
    agentName: cfg.general?.agentName || ctx.agent.name,
    configVersion: ctx.activeConfig.version,
    preferredLanguage: greetingLang,
    speaker: ttsConfig.speaker,
    ttsModel: ttsConfig.model,
    greetingText,
    audioBase64,
    audioMimeType: "audio/mpeg",
    knowledgeStats: ctx.knowledgeStats,
  };
}

export async function processVoiceDemoTurn(
  agentId,
  { file, text, history = [], languageCode = "ta-en", speaker }
) {
  const totalStart = Date.now();
  const ctx = await loadAgentVoiceContext(agentId);
  const sarvam = getSarvamClient();
  const cfg = ctx.activeConfig.config || {};

  const defaultTtsLang =
    languageCode && languageCode !== "unknown"
      ? resolveTtsLanguageCode(languageCode)
      : resolveTtsLanguageCode(cfg.general?.preferredLanguage);
  const ttsConfig = resolveTtsConfig(speaker || cfg.general?.voice);

  let callerText = typeof text === "string" ? text.trim() : "";
  let detectedLanguage =
    languageCode && languageCode !== "unknown"
      ? resolveSttLanguageCode(languageCode)
      : null;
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
      language_code: resolveSttLanguageCode(languageCode),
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
    const audioBase64 = await synthesizeSpeechChunk(sarvam, {
      text: fallbackReply,
      languageCode: "en-IN",
      ttsConfig,
    });
    const ttsMs = Date.now() - ttsStart;

    return {
      callerText: "",
      detectedLanguage,
      replyText: fallbackReply,
      audioBase64,
      audioMimeType: "audio/mpeg",
      timingsMs: {
        stt: sttMs,
        llm: 0,
        tts: ttsMs,
        total: Date.now() - totalStart,
      },
    };
  }

  const recentHistory = history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const llmStart = Date.now();
  const chatRes = await sarvam.chat.completions({
    model: "sarvam-105b-conversations",
    temperature: 0.35,
    max_tokens: 160,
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
  const audioBase64 = await synthesizeSpeechChunk(sarvam, {
    text: replyText,
    languageCode: ttsLang,
    ttsConfig,
  });
  const ttsMs = Date.now() - ttsStart;

  return {
    callerText,
    detectedLanguage,
    replyLanguage: ttsLang,
    speaker: ttsConfig.speaker,
    ttsModel: ttsConfig.model,
    replyText,
    audioBase64,
    audioMimeType: "audio/mpeg",
    timingsMs: {
      stt: sttMs,
      llm: llmMs,
      tts: ttsMs,
      total: Date.now() - totalStart,
    },
  };
}

export async function processVoiceDemoTurnStream(
  agentId,
  { file, text, history = [], languageCode = "ta-en", speaker },
  emitEvent
) {
  const totalStart = Date.now();
  const ctx = await loadAgentVoiceContext(agentId);
  const sarvam = getSarvamClient();
  const cfg = ctx.activeConfig.config || {};

  const defaultTtsLang =
    languageCode && languageCode !== "unknown"
      ? resolveTtsLanguageCode(languageCode)
      : resolveTtsLanguageCode(cfg.general?.preferredLanguage);
  const ttsConfig = resolveTtsConfig(speaker || cfg.general?.voice);

  let callerText = typeof text === "string" ? text.trim() : "";
  let detectedLanguage =
    languageCode && languageCode !== "unknown"
      ? resolveSttLanguageCode(languageCode)
      : null;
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
      language_code: resolveSttLanguageCode(languageCode),
    };
    if (ctx.keyterms.length > 0) {
      sttParams.keyterms = ctx.keyterms;
    }

    const sttRes = await sarvam.speechToText.transcribe(sttParams);
    sttMs = Date.now() - sttStart;
    callerText = String(sttRes?.transcript || "").trim();
    detectedLanguage = sttRes?.language_code || detectedLanguage;
  }

  emitEvent({
    type: "transcript",
    callerText,
    detectedLanguage,
    sttMs,
  });

  if (!callerText) {
    const fallbackReply =
      "Sorry, I could not hear that clearly. Could you please repeat your question?";
    const audioBase64 = await synthesizeSpeechChunk(sarvam, {
      text: fallbackReply,
      languageCode: "en-IN",
      ttsConfig,
    });
    const totalMs = Date.now() - totalStart;
    emitEvent({
      type: "audio",
      index: 0,
      text: fallbackReply,
      audioBase64,
      audioMimeType: "audio/mpeg",
    });
    emitEvent({
      type: "done",
      replyText: fallbackReply,
      replyLanguage: "en-IN",
      speaker: ttsConfig.speaker,
      ttsModel: ttsConfig.model,
      timingsMs: {
        stt: sttMs,
        llm: 0,
        tts: totalMs - sttMs,
        firstAudioMs: totalMs,
        total: totalMs,
      },
    });
    return;
  }

  const recentHistory = history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const llmStart = Date.now();
  const stream = await sarvam.chat.completions({
    model: "sarvam-105b-conversations",
    stream: true,
    temperature: 0.35,
    max_tokens: 160,
    messages: [
      { role: "system", content: ctx.voiceSystemPrompt },
      ...recentHistory,
      { role: "user", content: callerText },
    ],
  });

  let rawFull = "";
  let sentenceBuffer = "";
  const ttsJobs = [];

  const enqueueSentenceTts = (sentenceText) => {
    const cleaned = cleanTextForSpeech(sentenceText);
    if (!cleaned) return;
    const index = ttsJobs.length;
    const lang = chooseReplyTtsLanguage(
      detectedLanguage,
      defaultTtsLang,
      cleaned
    );
    const ttsStart = Date.now();
    const promise = synthesizeSpeechChunk(sarvam, {
      text: cleaned,
      languageCode: lang,
      ttsConfig,
    }).then((audioBase64) => ({
      index,
      text: cleaned,
      languageCode: lang,
      audioBase64,
      ttsMs: Date.now() - ttsStart,
    }));
    ttsJobs.push(promise);
  };

  for await (const chunk of stream) {
    const delta = chunk?.choices?.[0]?.delta?.content || "";
    if (!delta) continue;
    rawFull += delta;
    sentenceBuffer += delta;

    const { ready, remaining } = splitReadySentences(sentenceBuffer);
    sentenceBuffer = remaining;
    for (const sentence of ready) {
      enqueueSentenceTts(sentence);
    }
  }

  const llmMs = Date.now() - llmStart;

  if (sentenceBuffer.trim()) {
    enqueueSentenceTts(sentenceBuffer);
  }

  if (ttsJobs.length === 0) {
    enqueueSentenceTts("I am sorry, could you please repeat that?");
  }

  let firstAudioMs = null;
  let lastLang = defaultTtsLang;
  let ttsMsTotal = 0;

  for (const job of ttsJobs) {
    const res = await job;
    if (firstAudioMs === null) {
      firstAudioMs = Date.now() - totalStart;
    }
    lastLang = res.languageCode;
    ttsMsTotal += res.ttsMs;
    emitEvent({
      type: "audio",
      index: res.index,
      text: res.text,
      audioBase64: res.audioBase64,
      audioMimeType: "audio/mpeg",
    });
  }

  const replyText = cleanTextForSpeech(rawFull) || "I am sorry, could you please repeat that?";

  emitEvent({
    type: "done",
    replyText,
    replyLanguage: lastLang,
    speaker: ttsConfig.speaker,
    ttsModel: ttsConfig.model,
    timingsMs: {
      stt: sttMs,
      llm: llmMs,
      tts: ttsMsTotal,
      firstAudioMs: firstAudioMs ?? Date.now() - totalStart,
      total: Date.now() - totalStart,
    },
  });
}
