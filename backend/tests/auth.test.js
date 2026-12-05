import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createMockSupabase } from "./mockSupabase.js";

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
  const { createMockSupabase: factory } = await import("./mockSupabase.js");
  mockCtx.mock = factory();
  return { supabase: mockCtx.mock.supabase };
});

const { createApp } = await import("../src/app.js");

describe("Auth, requireAdmin (admin_users DB), Health & CORS", () => {
  let app;

  beforeEach(() => {
    mockCtx.mock.reset();
    app = createApp();
  });

  it("GET /api/health returns 200 without a token", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("nightowls-backend");
    expect(Number.isNaN(Date.parse(res.body.time))).toBe(false);
  });

  it("GET /api/auth/me with no token returns 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
  });

  it("GET /api/auth/me with invalid token returns 401", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer unknown-token");
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
  });

  it("GET /api/auth/me rejects valid Supabase user not in admin_users with 403", async () => {
    mockCtx.mock.setTokenUser("non-admin-token", {
      id: "11111111-1111-4111-8111-111111111111",
      email: "user@example.com",
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer non-admin-token");

    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe("FORBIDDEN");
  });

  it("GET /api/auth/me rejects inactive admin_users row with 403", async () => {
    const userId = "22222222-2222-4222-8222-222222222222";
    mockCtx.mock.setTokenUser("inactive-admin-token", {
      id: userId,
      email: "inactive@nightowls.test",
    });
    mockCtx.mock.db.admin_users.push({
      id: "aaaa0000-0000-4000-8000-000000000001",
      user_id: userId,
      email: "inactive@nightowls.test",
      role: "admin",
      is_active: false,
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer inactive-admin-token");

    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe("FORBIDDEN");
  });

  it("GET /api/auth/me allows active admin_users row with 200", async () => {
    const userId = "33333333-3333-4333-8333-333333333333";
    mockCtx.mock.setTokenUser("active-admin-token", {
      id: userId,
      email: "admin@nightowls.test",
    });
    mockCtx.mock.db.admin_users.push({
      id: "aaaa0000-0000-4000-8000-000000000002",
      user_id: userId,
      email: "admin@nightowls.test",
      role: "admin",
      is_active: true,
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer active-admin-token");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: userId,
        email: "admin@nightowls.test",
      },
      role: "admin",
    });
  });

  it("CORS omits Access-Control-Allow-Origin for disallowed origins", async () => {
    const disallowed = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.com");

    expect(disallowed.status).toBe(200);
    expect(disallowed.headers["access-control-allow-origin"]).toBeUndefined();

    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");

    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );
  });
});
