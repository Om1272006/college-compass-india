import { describe, expect, test } from "bun:test";
import { invitationEmailMatches, isInvitationUsable, normalizeInvitationEmail } from "../supabase/functions/accept-crm-invitation/validation";
import {
  buildInviteEmailContent,
  buildInviteUrl,
  escapeHtml,
  formatInviteRoleLabel,
  isAdminRole,
  normalizeBaseUrl,
} from "../supabase/functions/send-crm-invitation/helpers";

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

describe("CRM invitation email helpers", () => {
  test("authorizes only admin and super_admin callers", () => {
    expect(isAdminRole(["admin"])).toBe(true);
    expect(isAdminRole(["super_admin"])).toBe(true);
    expect(isAdminRole(["lead_manager"])).toBe(false);
    expect(isAdminRole(["user"])).toBe(false);
    expect(isAdminRole([])).toBe(false);
  });

  test("strictly uses configured APP_URL and ignores untrusted request origin", () => {
    expect(normalizeBaseUrl("https://evil.example.com/some/path", "https://www.aarambhveda.com/")).toBe("https://www.aarambhveda.com");
    expect(normalizeBaseUrl("https://preview.example.com/some/path", null)).toBeNull();
    expect(normalizeBaseUrl("https://preview.example.com", "javascript:alert(1)")).toBeNull();
    expect(normalizeBaseUrl("https://preview.example.com", "http://evil.example.com")).toBeNull();
    expect(normalizeBaseUrl(null, "http://localhost:8080")).toBe("http://localhost:8080");
  });

  test("builds invite acceptance URL and escapes HTML email content", () => {
    const inviteUrl = buildInviteUrl("https://www.aarambhveda.com", "abc123");
    expect(inviteUrl).toBe("https://www.aarambhveda.com/erp/accept-invite?token=abc123");
    expect(formatInviteRoleLabel("lead_manager")).toBe("CRM Team Member");
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe("&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;");

    const content = buildInviteEmailContent({
      email: "member@example.com",
      role: "lead_manager",
      inviteUrl,
      expiresAt: "2027-01-04T00:00:00.000Z",
      invitedByName: "Admin <Owner>",
    });

    expect(content.subject).toBe("You're invited to join Aarambh Veda CRM");
    expect(content.text).toContain(inviteUrl);
    expect(content.text).toContain("CRM Team Member");
    expect(content.html).toContain("Admin &lt;Owner&gt;");
    expect(content.html).not.toContain("<Owner>");
    expect(content.html).toContain(inviteUrl);
  });
});
