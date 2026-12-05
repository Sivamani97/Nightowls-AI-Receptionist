import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import {
  compileAgentInstructions,
  CORE_SAFETY_RULES,
} from "../src/utils/compileAgentInstructions.js";

const mockCtx = vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.PORT = "4000";
  process.env.SUPABASE_URL = "https://test-project.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.ADMIN_EMAILS = "admin@nightowls.test";
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";
  return { mock: null };
});

vi.mock("../src/config/supabase.js", async () => {
  const { createMockSupabase } = await import("./mockSupabase.js");
  mockCtx.mock = createMockSupabase();
  return { supabase: mockCtx.mock.supabase };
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

function makeConfig(overrides = {}) {
  return {
    general: {
      agentName: "Meera",
      businessName: "Business A",
      businessDescription: "Custom furniture showroom",
      greeting: "Vanakkam! Welcome to Business A.",
      preferredLanguage: "ta-en",
      voice: "meera",
      speakingStyle: "Warm and polite",
      timezone: "Asia/Kolkata",
      ...(overrides.general || {}),
    },
    conversation: {
      welcomeMessage: "Welcome!",
      selfIdentification: "I am Meera.",
      answerStyle: "Concise",
      unknownQuestionHandling: "Escalate to owner.",
      complaintHandling: "Apologise and escalate.",
      followUpQuestions: "Ask room type.",
      customerDetailCapture: "Collect name and phone.",
      closingStyle: "Thank caller.",
    },
    knowledge: {
      bookingInstructions: "Schedule showroom visit.",
      policies: "No returns on custom orders.",
      additionalInfo: "Parking available.",
    },
    safety: {
      escalateUnresolved: true,
      escalateComplaints: true,
      extraRules: ["Never offer discounts over 10%."],
    },
  };
}

describe("Tenant Isolation, Config Versioning, and Instruction Compiler", () => {
  let app;

  beforeEach(() => {
    mockCtx.mock.reset();
    seedAdmin();
    app = createApp();
  });

  it("enforces strict business isolation on services, FAQs, agents, and updates", async () => {
    const resA = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Business A" });
    const resB = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Business B" });

    const bizA = resA.body.data.id;
    const bizB = resB.body.data.id;

    const svcB = await request(app)
      .post(`/api/businesses/${bizB}/services`)
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Secret Service B", price: 999 });

    const faqB = await request(app)
      .post(`/api/businesses/${bizB}/faqs`)
      .set("Authorization", "Bearer admin-token")
      .send({ question: "Secret Q B?", answer: "Secret A B" });

    const agentB = await request(app)
      .post(`/api/businesses/${bizB}/agents`)
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Agent B" });

    // Requesting B's resources through A's business route returns 404
    const getSvcCross = await request(app)
      .get(`/api/businesses/${bizA}/services/${svcB.body.data.id}`)
      .set("Authorization", "Bearer admin-token");
    expect(getSvcCross.status).toBe(404);

    const patchFaqCross = await request(app)
      .patch(`/api/businesses/${bizA}/faqs/${faqB.body.data.id}`)
      .set("Authorization", "Bearer admin-token")
      .send({ answer: "Tampered" });
    expect(patchFaqCross.status).toBe(404);

    const getAgentCross = await request(app)
      .get(`/api/businesses/${bizA}/agents/${agentB.body.data.id}`)
      .set("Authorization", "Bearer admin-token");
    expect(getAgentCross.status).toBe(404);

    // Updating business A does not alter business B
    await request(app)
      .patch(`/api/businesses/${bizA}`)
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Business A Renamed" });

    const checkB = await request(app)
      .get(`/api/businesses/${bizB}`)
      .set("Authorization", "Bearer admin-token");
    expect(checkB.body.data.name).toBe("Business B");
  });

  it("versions agent configs atomically (v1, v2) and restores v1 as v3 without mutating history", async () => {
    const biz = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Versioned Biz" });
    const bizId = biz.body.data.id;

    const agent = await request(app)
      .post(`/api/businesses/${bizId}/agents`)
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Receptionist" });
    const agentId = agent.body.data.id;

    // Missing change_note rejected
    const badSave = await request(app)
      .put(`/api/agents/${agentId}/config`)
      .set("Authorization", "Bearer admin-token")
      .send({ config: makeConfig(), change_note: "" });
    expect(badSave.status).toBe(400);

    // Save v1
    const v1 = await request(app)
      .put(`/api/agents/${agentId}/config`)
      .set("Authorization", "Bearer admin-token")
      .send({
        config: makeConfig({ general: { greeting: "Greeting v1" } }),
        change_note: "Initial v1",
      });
    expect(v1.status).toBe(200);
    expect(v1.body.data.version).toBe(1);
    expect(v1.body.data.is_active).toBe(true);

    // Save v2
    const v2 = await request(app)
      .put(`/api/agents/${agentId}/config`)
      .set("Authorization", "Bearer admin-token")
      .send({
        config: makeConfig({ general: { greeting: "Greeting v2" } }),
        change_note: "Updated greeting v2",
      });
    expect(v2.status).toBe(200);
    expect(v2.body.data.version).toBe(2);
    expect(v2.body.data.is_active).toBe(true);

    // Restore v1 -> creates v3
    const v3 = await request(app)
      .post(`/api/agents/${agentId}/config-versions/1/restore`)
      .set("Authorization", "Bearer admin-token");
    expect(v3.status).toBe(200);
    expect(v3.body.data.version).toBe(3);
    expect(v3.body.data.is_active).toBe(true);
    expect(v3.body.data.config.general.greeting).toBe("Greeting v1");

    const versionsRes = await request(app)
      .get(`/api/agents/${agentId}/config-versions`)
      .set("Authorization", "Bearer admin-token");
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.body.data.map((v) => v.version)).toEqual([3, 2, 1]);
    expect(versionsRes.body.data.filter((v) => v.is_active).length).toBe(1);
    expect(versionsRes.body.data.find((v) => v.version === 3).is_active).toBe(true);

    // v1 and v2 remain intact
    const readV2 = await request(app)
      .get(`/api/agents/${agentId}/config-versions/2`)
      .set("Authorization", "Bearer admin-token");
    expect(readV2.body.data.config.general.greeting).toBe("Greeting v2");
    expect(readV2.body.data.is_active).toBe(false);

    // Preview compiled instructions endpoint works
    const previewRes = await request(app)
      .get(`/api/agents/${agentId}/instructions/preview`)
      .set("Authorization", "Bearer admin-token");
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.version).toBe(3);
    expect(previewRes.body.data.instructions).toContain("Greeting v1");
  });

  it("compileAgentInstructions is deterministic, includes safety rules, handles missing prices, and excludes other business data", () => {
    const biz = {
      name: "Kaveri Teak",
      category: "Furniture",
      timezone: "Asia/Kolkata",
    };
    const cfg = makeConfig({
      general: { businessName: "Kaveri Teak" },
    });
    const services = [
      {
        name: "Teak Sofa",
        price: 48000,
        currency: "INR",
        is_active: true,
        sort_order: 1,
      },
      {
        name: "Custom Table",
        price: null,
        price_note: "Quote on request",
        currency: "INR",
        is_active: true,
        sort_order: 2,
      },
    ];
    const faqs = [
      {
        question: "Do you deliver?",
        answer: "Yes, across Chennai.",
        language: "en",
        is_active: true,
        sort_order: 1,
      },
    ];
    const hours = [
      { day_of_week: 0, is_closed: true, opens_at: null, closes_at: null },
      { day_of_week: 1, is_closed: false, opens_at: "09:30", closes_at: "20:00" },
    ];
    const holidays = [{ date: "2026-01-15", label: "Pongal" }];

    const out1 = compileAgentInstructions(biz, cfg, services, faqs, hours, holidays);
    const out2 = compileAgentInstructions(biz, cfg, services, faqs, hours, holidays);

    expect(out1).toBe(out2);
    expect(out1).toContain("INR 48000");
    expect(out1).toContain("Price must be confirmed by the business");
    expect(out1).toContain("Pongal");
    expect(out1).not.toContain("Secret Service B");

    for (const rule of CORE_SAFETY_RULES) {
      expect(out1).toContain(rule);
    }
  });
});
