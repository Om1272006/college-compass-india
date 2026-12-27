import { describe, expect, test } from "bun:test";
import { invitationEmailMatches, isInvitationUsable, normalizeInvitationEmail } from "../supabase/functions/accept-crm-invitation/validation";

describe("CRM invitation validation", () => {
  const now = Date.parse("2026-12-27T12:00:00.000Z");

  test("accepts a pending invitation that has not expired", () => {
    expect(isInvitationUsable({ status: "pending", expires_at: "2026-12-28T12:00:00.000Z" }, now)).toBe(true);
  });

  test("rejects expired, used, and invalid-expiry invitations", () => {
    expect(isInvitationUsable({ status: "pending", expires_at: "2026-12-27T11:59:59.000Z" }, now)).toBe(false);
    expect(isInvitationUsable({ status: "accepted", expires_at: "2026-12-28T12:00:00.000Z" }, now)).toBe(false);
    expect(isInvitationUsable({ status: "pending", expires_at: "not-a-date" }, now)).toBe(false);
  });

  test("matches the invitation only to the same email, case-insensitively", () => {
    expect(normalizeInvitationEmail("  Staff@Example.com ")).toBe("staff@example.com");
    expect(invitationEmailMatches("Staff@Example.com", "staff@example.com")).toBe(true);
    expect(invitationEmailMatches("staff@example.com", "other@example.com")).toBe(false);
    expect(invitationEmailMatches("staff@example.com", null)).toBe(false);
  });
});