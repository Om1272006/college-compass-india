import assert from "node:assert/strict";
import { describe, test, beforeEach, afterEach } from "node:test";
import type { ApiResponse } from "../api/_lib/invitationCore.js";
import {
  buildInviteUrl,
  canAssignRole,
  getAssignableRoles,
  isValidEmail,
  resolveTrustedAppUrl,
} from "../api/_lib/invitationCore.js";
import invitationsHandler from "../api/invitations.js";
import sendInvitationHandler from "../api/send-crm-invitation.js";
import acceptInviteHandler from "../api/accept-invite.js";

const VALID_TOKEN = "a".repeat(64);
const VALID_UUID = "11111111-1111-4111-8111-111111111111";

type MockRes = {
  statusCode: number;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
  res: ApiResponse;
};

function createMockRes(): MockRes {
  const state: MockRes = {
    statusCode: 200,
    headers: {},
    body: null,
    res: {
      status(code: number) {
        state.statusCode = code;
        return state.res;
      },
      json(body: Record<string, unknown>) {
        state.body = body;
      },
      setHeader(name: string, value: string) {
        state.headers[name.toLowerCase()] = value;
      },
      end() {},
    },
  };
  return state;
}

const originalFetch = globalThis.fetch;
const savedEnv = { ...process.env };

function setTestEnv(overrides: Record<string, string | undefined> = {}) {
  process.env.SUPABASE_URL = "https://mock.supabase.co";
  process.env.SUPABASE_ANON_KEY = "mock-anon-key";
  process.env.RESEND_API_KEY = "re_mock_key";
  process.env.RESEND_FROM_EMAIL = "Aarambh Veda <noreply@aarambhveda.com>";
  process.env.APP_URL = "https://www.aarambhveda.com";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Aarambh Veda Vercel Serverless Invitation Security", () => {
  beforeEach(() => {
    setTestEnv();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(process.env)) {
      if (!(key in savedEnv)) delete process.env[key];
    }
    Object.assign(process.env, savedEnv);
  });

  test("1. Unauthenticated API requests return 401", async () => {
    const res1 = createMockRes();
    await invitationsHandler({ method: "POST", headers: {}, body: { email: "a@b.com", role: "lead_manager" } }, res1.res);
    assert.equal(res1.statusCode, 401);

    const res2 = createMockRes();
    await sendInvitationHandler({ method: "POST", headers: {}, body: { invitationId: VALID_UUID } }, res2.res);
    assert.equal(res2.statusCode, 401);

    const res3 = createMockRes();
    await acceptInviteHandler({ method: "POST", headers: {}, body: { action: "claim", token: VALID_TOKEN } }, res3.res);
    assert.equal(res3.statusCode, 401);
  });

  test("2. Employee cannot invite Admin (returns 403)", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "u1", email: "emp@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "lead_manager" }]);
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer emp-token" },
        body: { email: "target@aarambhveda.com", role: "admin" },
      },
      res.res,
    );
    assert.equal(res.statusCode, 403);
    assert.deepEqual(getAssignableRoles(["lead_manager"]), []);
  });

  test("3. Regular Admin cannot invite Super Admin (returns 403)", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "u2", email: "admin@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "admin" }]);
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer admin-token" },
        body: { email: "target@aarambhveda.com", role: "super_admin" },
      },
      res.res,
    );
    assert.equal(res.statusCode, 403);
    assert.equal(canAssignRole(["admin"], "super_admin"), false);
    assert.equal(canAssignRole(["admin"], "admin"), true);
    assert.equal(canAssignRole(["admin"], "lead_manager"), true);
  });

  test("4 & 7. Super Admin can invite super_admin and email URL strictly uses APP_URL (ignores Origin)", async () => {
    let capturedEmailBody: { to: string[]; html: string; text: string } | null = null;
    let deliveryRecorded: Record<string, unknown> | null = null;

    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "sa1", email: "owner@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "super_admin" }]);
      if (url.includes("/rest/v1/profiles")) return jsonResponse([{ full_name: "Owner" }]);
      if (url.includes("/rest/v1/rpc/create_crm_invitation")) {
        return jsonResponse({
          id: VALID_UUID,
          email: "newadmin@aarambhveda.com",
          role: "super_admin",
          status: "pending",
          expires_at: "2027-01-05T00:00:00.000Z",
          email_delivery_status: "pending",
          created_at: "2026-12-29T00:00:00.000Z",
          token: VALID_TOKEN,
        });
      }
      if (url === "https://api.resend.com/emails") {
        capturedEmailBody = JSON.parse(String(init?.body));
        return jsonResponse({ id: "re_email_123" });
      }
      if (url.includes("/rest/v1/rpc/record_crm_invitation_delivery")) {
        deliveryRecorded = JSON.parse(String(init?.body));
        return jsonResponse(null);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: {
          authorization: "Bearer super-token",
          origin: "https://evil-phishing.example.com",
          referer: "https://evil-phishing.example.com/admin",
        },
        body: {
          email: "NewAdmin@AarambhVeda.com",
          role: "super_admin",
          appOrigin: "https://evil-phishing.example.com",
        },
      },
      res.res,
    );

    assert.equal(res.statusCode, 201);
    assert.equal(res.body?.sent, true);
    // Token must NEVER be leaked back in the API response
    assert.equal("token" in ((res.body?.invitation as Record<string, unknown>) || {}), false);
    assert.ok(capturedEmailBody);
    const expectedUrl = buildInviteUrl("https://www.aarambhveda.com", VALID_TOKEN);
    assert.ok(capturedEmailBody!.text.includes(expectedUrl));
    assert.ok(!capturedEmailBody!.html.includes("evil-phishing.example.com"));
    assert.equal(deliveryRecorded?._delivery_status, "sent");
    assert.equal(resolveTrustedAppUrl("https://www.aarambhveda.com/some/path"), "https://www.aarambhveda.com");
    assert.equal(resolveTrustedAppUrl("http://evil.com"), null);
  });

  test("5. Invalid email is rejected with 400", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "sa1", email: "owner@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "super_admin" }]);
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer super-token" },
        body: { email: "not-an-email", role: "lead_manager" },
      },
      res.res,
    );
    assert.equal(res.statusCode, 400);
    assert.equal(isValidEmail("bad@"), false);
    assert.equal(isValidEmail("valid@aarambhveda.com"), true);
  });

  test("6. Duplicate pending invitation returns 409", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "sa1", email: "owner@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "super_admin" }]);
      if (url.includes("/rest/v1/rpc/create_crm_invitation")) {
        return jsonResponse(
          { code: "23505", message: "An active pending invitation already exists for this email." },
          409,
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer super-token" },
        body: { email: "dup@aarambhveda.com", role: "lead_manager" },
      },
      res.res,
    );
    assert.equal(res.statusCode, 409);
  });

  test("8 & 9. Expired and already-used invitations return 410", async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("/rest/v1/rpc/validate_crm_invitation")) {
        const body = JSON.parse(String(init?.body));
        if (body._token === "b".repeat(64)) {
          return jsonResponse({ valid: false, code: "expired", error: "This invitation has expired." });
        }
        return jsonResponse({ valid: false, code: "already_used", error: "This invitation has already been used." });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const expired = createMockRes();
    await acceptInviteHandler(
      { method: "POST", body: { action: "validate", token: "b".repeat(64) } },
      expired.res,
    );
    assert.equal(expired.statusCode, 410);
    assert.equal(expired.body?.code, "expired");

    const used = createMockRes();
    await acceptInviteHandler(
      { method: "POST", body: { action: "validate", token: "c".repeat(64) } },
      used.res,
    );
    assert.equal(used.statusCode, 410);
    assert.equal(used.body?.code, "already_used");
  });

  test("10. Existing user can claim invitation with matching verified email", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.includes("/rest/v1/rpc/claim_crm_invitation")) {
        return jsonResponse({
          accepted: true,
          email: "existing@aarambhveda.com",
          role: "lead_manager",
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await acceptInviteHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer user-jwt" },
        body: { action: "claim", token: VALID_TOKEN },
      },
      res.res,
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body?.accepted, true);
    assert.equal(res.body?.role, "lead_manager");
  });

  test("11. Email mismatch on claim is rejected with 403", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.includes("/rest/v1/rpc/claim_crm_invitation")) {
        return jsonResponse(
          { code: "42501", message: "Signed-in email does not match the invited email address." },
          403,
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await acceptInviteHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer wrong-user-jwt" },
        body: { action: "claim", token: VALID_TOKEN },
      },
      res.res,
    );
    assert.equal(res.statusCode, 403);
  });

  test("12. Resend errors return 502 and record delivery failure (never fake success)", async () => {
    let recordedStatus: string | null = null;

    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "sa1", email: "owner@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "super_admin" }]);
      if (url.includes("/rest/v1/profiles")) return jsonResponse([{ full_name: "Owner" }]);
      if (url.includes("/rest/v1/rpc/rotate_crm_invitation_token")) {
        return jsonResponse({
          id: VALID_UUID,
          email: "member@aarambhveda.com",
          role: "lead_manager",
          status: "pending",
          expires_at: "2027-01-05T00:00:00.000Z",
          token: VALID_TOKEN,
        });
      }
      if (url === "https://api.resend.com/emails") {
        return jsonResponse({ message: "Domain not verified" }, 403);
      }
      if (url.includes("/rest/v1/rpc/record_crm_invitation_delivery")) {
        recordedStatus = JSON.parse(String(init?.body))._delivery_status;
        return jsonResponse(null);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await sendInvitationHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer super-token" },
        body: { invitationId: VALID_UUID },
      },
      res.res,
    );
    assert.equal(res.statusCode, 502);
    assert.equal(res.body?.sent, false);
    assert.equal(recordedStatus, "failed");
    assert.ok(String(res.body?.error).includes("Domain not verified"));
  });

  test("Self-invite is rejected with 403", async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return jsonResponse({ id: "a1", email: "admin@aarambhveda.com" });
      if (url.includes("/rest/v1/user_roles")) return jsonResponse([{ role: "admin" }]);
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const res = createMockRes();
    await invitationsHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer admin-token" },
        body: { email: "admin@aarambhveda.com", role: "admin" },
      },
      res.res,
    );
    assert.equal(res.statusCode, 403);
  });

  test("Missing APP_URL fails closed with 500 instead of trusting Origin", async () => {
    setTestEnv({ APP_URL: undefined });
    const res = createMockRes();
    await sendInvitationHandler(
      {
        method: "POST",
        headers: {
          authorization: "Bearer super-token",
          origin: "https://attacker.example.com",
        },
        body: { invitationId: VALID_UUID },
      },
      res.res,
    );
    assert.equal(res.statusCode, 500);
    assert.equal(res.body?.code, "app_url_not_configured");
  });
});
