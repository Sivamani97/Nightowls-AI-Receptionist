import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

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

describe("Businesses lifecycle, validation, audit logs & overview summary", () => {
  let app;

  beforeEach(() => {
    mockCtx.mock.reset();
    seedAdmin();
    app = createApp();
  });

  it("enforces business lifecycle state transitions and soft archive via DELETE", async () => {
    // Create draft business without owner details
    const createRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({
        name: "Sunrise Clinic",
        category: "Healthcare",
        owner_mobile: "9876543210",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe("draft");
    expect(createRes.body.data.owner_mobile).toBe("+919876543210");
    const bizId = createRes.body.data.id;

    // Cannot activate without owner_name
    const badActivate = await request(app)
      .post(`/api/businesses/${bizId}/activate`)
      .set("Authorization", "Bearer admin-token");
    expect(badActivate.status).toBe(409);

    // Cannot suspend draft business
    const badSuspend = await request(app)
      .post(`/api/businesses/${bizId}/suspend`)
      .set("Authorization", "Bearer admin-token");
    expect(badSuspend.status).toBe(409);

    // Add owner_name then activate
    await request(app)
      .patch(`/api/businesses/${bizId}`)
      .set("Authorization", "Bearer admin-token")
      .send({ owner_name: "Dr. Meena" });

    const activateRes = await request(app)
      .post(`/api/businesses/${bizId}/activate`)
      .set("Authorization", "Bearer admin-token");
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.status).toBe("active");

    // Suspend active business
    const suspendRes = await request(app)
      .post(`/api/businesses/${bizId}/suspend`)
      .set("Authorization", "Bearer admin-token");
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe("suspended");

    // DELETE performs soft archive, not hard delete
    const deleteRes = await request(app)
      .delete(`/api/businesses/${bizId}`)
      .set("Authorization", "Bearer admin-token");
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.status).toBe("archived");
    expect(deleteRes.body.data.archived_at).toBeTruthy();

    // Archived hidden from default list
    const defaultList = await request(app)
      .get("/api/businesses")
      .set("Authorization", "Bearer admin-token");
    expect(defaultList.status).toBe(200);
    expect(defaultList.body.total).toBe(0);

    // Archived visible when status=archived
    const archivedList = await request(app)
      .get("/api/businesses?status=archived")
      .set("Authorization", "Bearer admin-token");
    expect(archivedList.status).toBe(200);
    expect(archivedList.body.total).toBe(1);

    // Cannot activate archived directly without restore
    const activateArchived = await request(app)
      .post(`/api/businesses/${bizId}/activate`)
      .set("Authorization", "Bearer admin-token");
    expect(activateArchived.status).toBe(409);

    // Restore brings it back to draft
    const restoreRes = await request(app)
      .post(`/api/businesses/${bizId}/restore`)
      .set("Authorization", "Bearer admin-token");
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.status).toBe("draft");
    expect(restoreRes.body.data.archived_at).toBeNull();

    // Audit activity log recorded all actions
    const activityRes = await request(app)
      .get(`/api/businesses/${bizId}/activity`)
      .set("Authorization", "Bearer admin-token");
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data.length).toBeGreaterThanOrEqual(6);
  });

  it("rejects invalid phone, email, and timezone with 400", async () => {
    const badPhone = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Bad Phone Biz", owner_mobile: "not-a-phone" });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.error?.code).toBe("VALIDATION_ERROR");

    const badEmail = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Bad Email Biz", email: "not-an-email" });
    expect(badEmail.status).toBe(400);

    const badTz = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({ name: "Bad TZ Biz", timezone: "Mars/Olympus" });
    expect(badTz.status).toBe(400);
  });

  it("GET /api/overview/summary returns real counts from the database", async () => {
    await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({
        name: "Biz One",
        owner_name: "Owner One",
        owner_mobile: "+919876543210",
      });

    const b2 = await request(app)
      .post("/api/businesses")
      .set("Authorization", "Bearer admin-token")
      .send({
        name: "Biz Two",
        owner_name: "Owner Two",
        owner_mobile: "+919876543211",
      });

    await request(app)
      .post(`/api/businesses/${b2.body.data.id}/activate`)
      .set("Authorization", "Bearer admin-token");

    const summary = await request(app)
      .get("/api/overview/summary")
      .set("Authorization", "Bearer admin-token");

    expect(summary.status).toBe(200);
    expect(summary.body.data).toEqual({
      totalBusinesses: 2,
      activeBusinesses: 1,
      suspendedBusinesses: 0,
      archivedBusinesses: 0,
      totalAgents: 0,
      activeAgents: 0,
      phoneNumbers: 0,
      totalCalls: 0,
      totalLeads: 0,
      whatsappMessages: 0,
    });
  });
});
