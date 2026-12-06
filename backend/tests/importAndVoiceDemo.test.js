import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { extractTextFromUploadedFile } from "../src/modules/knowledgeImport/documentParser.js";

const mockCtx = vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.PORT = "4000";
  process.env.SUPABASE_URL = "https://test-project.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.ADMIN_EMAILS = "admin@nightowls.test";
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";
  process.env.SARVAM_API_KEY = "test-sarvam-key";
  return {
    mock: null,
    sarvam: {
      chatCompletions: vi.fn(),
      sttTranscribe: vi.fn(),
      ttsConvert: vi.fn(),
    },
  };
});

vi.mock("../src/config/supabase.js", async () => {
  const { createMockSupabase } = await import("./mockSupabase.js");
  mockCtx.mock = createMockSupabase();
  return { supabase: mockCtx.mock.supabase };
});

vi.mock("../src/config/sarvam.js", async () => {
  const actual = await vi.importActual("../src/config/sarvam.js");
  return {
    ...actual,
    getSarvamClient: () => ({
      chat: { completions: mockCtx.sarvam.chatCompletions },
      speechToText: { transcribe: mockCtx.sarvam.sttTranscribe },
      textToSpeech: { convert: mockCtx.sarvam.ttsConvert },
    }),
  };
});

const { createApp } = await import("../src/app.js");

const ADMIN_ID = "33333333-3333-4333-8333-333333333333";

function seedAdmin() {
  mockCtx.mock.setTokenUser("admin-token", {
    id: ADMIN_ID,
    email: "admin@nightowls.test",
  });
  mockCtx.mock.db.admin_users.push({
    id: "aaaa0000-0000-4000-8000-000000000001",
    user_id: ADMIN_ID,
    email: "admin@nightowls.test",
    role: "admin",
    is_active: true,
  });
}

describe("Document Import & Live Phone Call Demo", () => {
  let app;

  beforeEach(() => {
    mockCtx.mock.reset();
    seedAdmin();
    vi.clearAllMocks();
    app = createApp();
  });

  it("extracts text from TXT, CSV, JSON, and MD buffers and rejects unsupported formats", async () => {
    const txt = await extractTextFromUploadedFile({
      originalname: "details.txt",
      buffer: Buffer.from("Welcome to Kaveri Furniture", "utf8"),
    });
    expect(txt).toBe("Welcome to Kaveri Furniture");

    const json = await extractTextFromUploadedFile({
      originalname: "details.json",
      buffer: Buffer.from('{"name":"Test"}', "utf8"),
    });
    expect(json).toContain('"name": "Test"');

    await expect(
      extractTextFromUploadedFile({
        originalname: "malware.exe",
        buffer: Buffer.from("abc", "utf8"),
      })
    ).rejects.toMatchObject({ status: 400, code: "UNSUPPORTED_FILE_TYPE" });
  });

  it("extracts client details from uploaded file, applies to workspace, and runs voice demo call", async () => {
    const bizRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Kaveri Teak" });
    const bizId = bizRes.body.data.id;

    mockCtx.sarvam.chatCompletions.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              businessProfile: {
                name: "Kaveri Teak Showroom",
                category: "Furniture",
                owner_name: "Arun",
                owner_mobile: "9876543210",
                address: "12 Anna Salai, Chennai",
                timezone: "Asia/Kolkata",
                preferred_languages: ["ta", "en"],
              },
              services: [
                {
                  name: "Teak Sofa Set",
                  price: 45000,
                  currency: "INR",
                  price_note: "3+1+1 set",
                },
                {
                  name: "Custom Wardrobe",
                  price: null,
                  price_note: "Quote after measurement",
                },
              ],
              faqs: [
                {
                  question: "Do you deliver across Chennai?",
                  answer: "Yes, free delivery within Chennai.",
                  language: "en",
                },
              ],
              hours: [
                { day_of_week: 0, is_closed: true, opens_at: null, closes_at: null },
                { day_of_week: 1, is_closed: false, opens_at: "09:30", closes_at: "20:30" },
              ],
              holidays: [{ date: "2026-01-15", label: "Pongal" }],
              agentConfig: {
                greeting: "Vanakkam! Welcome to Kaveri Teak Showroom.",
                preferredLanguage: "ta-en",
                bookingInstructions: "Schedule showroom visit.",
              },
            }),
          },
        },
      ],
    });

    const extractRes = await request(app)
      .post(`/api/businesses/${bizId}/import/extract`)
      .set("Authorization", "Bearer admin-token")
      .attach("file", Buffer.from("Kaveri Teak Showroom\nTeak Sofa Set Rs 45000", "utf8"), {
        filename: "onboarding.txt",
        contentType: "text/plain",
      });

    expect(extractRes.status).toBe(200);
    expect(extractRes.body.data.preview.businessProfile.owner_mobile).toBe(
      "+919876543210"
    );
    expect(extractRes.body.data.preview.services).toHaveLength(2);

    const applyRes = await request(app)
      .post(`/api/businesses/${bizId}/import/apply`)
      .set("Authorization", "Bearer admin-token")
      .send({
        applyProfile: true,
        replaceServices: false,
        replaceFaqs: false,
        applyHours: true,
        applyHolidays: true,
        applyAgentConfig: true,
        change_note: "Imported from onboarding.txt",
        data: extractRes.body.data.preview,
      });

    expect(applyRes.status).toBe(200);
    expect(applyRes.body.data.configVersion).toBe(1);
    expect(applyRes.body.data.counts.servicesAdded).toBe(2);
    expect(applyRes.body.data.counts.faqsAdded).toBe(1);
    expect(applyRes.body.data.instructionsPreview).toContain("INR 45000");
    expect(applyRes.body.data.instructionsPreview).toContain(
      "Price must be confirmed by the business"
    );

    const agentId = applyRes.body.data.agentId;

    // Start Demo Call
    mockCtx.sarvam.ttsConvert.mockResolvedValueOnce({
      audios: ["UklGRg=="],
    });

    const startRes = await request(app)
      .post(`/api/agents/${agentId}/demo/start`)
      .set("Authorization", "Bearer admin-token")
      .send({ languageCode: "ta-IN", speaker: "priya" });

    expect(startRes.status).toBe(200);
    expect(startRes.body.data.greetingText).toContain("Vanakkam!");
    expect(startRes.body.data.audioBase64).toBe("UklGRg==");

    // Voice Turn with uploaded audio clip
    mockCtx.sarvam.sttTranscribe.mockResolvedValueOnce({
      transcript: "Teak sofa price enna?",
      language_code: "ta-IN",
    });
    mockCtx.sarvam.chatCompletions.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content:
              "Our Teak Sofa Set is priced at INR 45000 for a 3+1+1 set.",
          },
        },
      ],
    });
    mockCtx.sarvam.ttsConvert.mockResolvedValueOnce({
      audios: ["SUQz"],
    });

    const turnRes = await request(app)
      .post(`/api/agents/${agentId}/demo/turn`)
      .set("Authorization", "Bearer admin-token")
      .field("languageCode", "unknown")
      .field("speaker", "priya")
      .field("history", JSON.stringify([]))
      .attach("audio", Buffer.from("fake-webm-audio", "utf8"), {
        filename: "caller.webm",
        contentType: "audio/webm",
      });

    expect(turnRes.status).toBe(200);
    expect(turnRes.body.data.callerText).toBe("Teak sofa price enna?");
    expect(turnRes.body.data.replyText).toContain("INR 45000");
    expect(turnRes.body.data.audioBase64).toBe("SUQz");
    expect(mockCtx.sarvam.sttTranscribe).toHaveBeenCalledTimes(1);
    expect(mockCtx.sarvam.chatCompletions).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "sarvam-105b-conversations",
      })
    );

    // Streaming turn with Tanglish (Tamil script + English) selects ta-IN and bulbul:v4-flash
    mockCtx.sarvam.sttTranscribe.mockResolvedValueOnce({
      transcript: "Sofa delivery eppo kidaikum?",
      language_code: "ta-IN",
    });
    mockCtx.sarvam.chatCompletions.mockResolvedValueOnce(
      (async function* () {
        yield { choices: [{ delta: { content: "வணக்கம்! Teak Sofa Set " } }] };
        yield { choices: [{ delta: { content: "Chennai-க்கு delivery உண்டு. " } }] };
        yield { choices: [{ delta: { content: "Visit book பண்ணலாமா?" } }] };
      })()
    );
    mockCtx.sarvam.ttsConvert
      .mockResolvedValueOnce({ audios: ["CHUNK1"] })
      .mockResolvedValueOnce({ audios: ["CHUNK2"] });

    const streamRes = await request(app)
      .post(`/api/agents/${agentId}/demo/turn-stream`)
      .set("Authorization", "Bearer admin-token")
      .field("languageCode", "ta-en")
      .field("speaker", "simran_en_customer")
      .field("history", JSON.stringify([]))
      .attach("audio", Buffer.from("fake-webm-audio", "utf8"), {
        filename: "caller.webm",
        contentType: "audio/webm",
      });

    expect(streamRes.status).toBe(200);
    const events = streamRes.text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.some((e) => e.type === "transcript" && e.callerText === "Sofa delivery eppo kidaikum?")).toBe(true);
    const audioEvents = events.filter((e) => e.type === "audio");
    expect(audioEvents.length).toBe(2);
    expect(events.find((e) => e.type === "done")?.replyLanguage).toBe("ta-IN");
    expect(mockCtx.sarvam.ttsConvert).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "bulbul:v4-flash",
        speaker: "simran_en_customer",
        language_code: "ta-IN",
        speech_sample_rate: 16000,
      })
    );
  });
});
