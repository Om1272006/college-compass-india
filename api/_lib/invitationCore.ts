export type ApiRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

export type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: Record<string, unknown>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
};

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EMAIL_REGEX =
  /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
export const INVITE_TOKEN_REGEX = /^[a-f0-9]{64}$/i;

export const INVITABLE_ROLES = [
  "lead_manager",
  "content_manager",
  "seo_manager",
  "editor",
  "admin",
  "super_admin",
] as const;

export type InvitableRole = (typeof INVITABLE_ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  lead_manager: "Employee (CRM Team Member)",
  content_manager: "Content Manager",
  seo_manager: "SEO Manager",
  editor: "Editor",
  admin: "Admin",
  super_admin: "Super Admin",
};

export function formatRoleLabel(role: string): string {
  return (
    ROLE_LABELS[role] ||
    role.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase())
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= 5 &&
    normalized.length <= 255 &&
    EMAIL_REGEX.test(normalized)
  );
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isValidInviteToken(token: string): boolean {
  return INVITE_TOKEN_REGEX.test(token.trim());
}

export function isAdminRole(roles: string[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin");
}

export function isSuperAdminRole(roles: string[]): boolean {
  return roles.includes("super_admin");
}

export function isInvitableRole(role: string): role is InvitableRole {
  return (INVITABLE_ROLES as readonly string[]).includes(role);
}

export function getAssignableRoles(callerRoles: string[]): InvitableRole[] {
  if (isSuperAdminRole(callerRoles)) {
    return [...INVITABLE_ROLES];
  }
  if (isAdminRole(callerRoles)) {
    return INVITABLE_ROLES.filter((role) => role !== "super_admin");
  }
  return [];
}

export function canAssignRole(callerRoles: string[], targetRole: string): boolean {
  if (!isInvitableRole(targetRole)) return false;
  if (targetRole === "super_admin") {
    return isSuperAdminRole(callerRoles);
  }
  return isAdminRole(callerRoles);
}

/**
 * Strictly resolves the trusted application origin from server-side APP_URL ONLY.
 * Never trusts request Origin, Referer, Host, or client-supplied URLs.
 */
export function resolveTrustedAppUrl(configuredAppUrl?: string | null): string | null {
  if (!configuredAppUrl || typeof configuredAppUrl !== "string") return null;
  const trimmed = configuredAppUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isLocal =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLocal)) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildInviteUrl(trustedAppUrl: string, token: string): string {
  const url = new URL("/erp/accept-invite", trustedAppUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isInvitationUsable(
  invitation: { status?: string; expires_at?: string },
  now = Date.now(),
): boolean {
  const expiresAt = Date.parse(invitation.expires_at || "");
  return (
    invitation.status === "pending" &&
    Number.isFinite(expiresAt) &&
    expiresAt > now
  );
}

export function buildInviteEmailContent(params: {
  email: string;
  role: string;
  inviteUrl: string;
  expiresAt: string;
  invitedByName?: string | null;
}) {
  const roleLabel = formatRoleLabel(params.role);
  const inviter = params.invitedByName?.trim();
  const formattedExpiry = Number.isFinite(Date.parse(params.expiresAt))
    ? new Date(params.expiresAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : params.expiresAt;

  const subject = "You're invited to join Aarambh Veda CRM";
  const introText = inviter
    ? `${inviter} has invited you to join the Aarambh Veda CRM as ${roleLabel}.`
    : `You have been invited to join the Aarambh Veda CRM as ${roleLabel}.`;

  const text = [
    introText,
    "",
    "Use the secure link below to accept your invitation and access the CRM:",
    params.inviteUrl,
    "",
    `Invited email: ${params.email}`,
    `Role: ${roleLabel}`,
    `This invitation expires on ${formattedExpiry}.`,
    "",
    "This link can only be used once and is tied to the invited email address.",
    "If you were not expecting this invitation, you can safely ignore this email.",
  ].join("\n");

  const safeIntro = escapeHtml(introText);
  const safeEmail = escapeHtml(params.email);
  const safeRole = escapeHtml(roleLabel);
  const safeExpiry = escapeHtml(formattedExpiry);
  const safeUrl = escapeHtml(params.inviteUrl);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">
            <tr>
              <td style="padding:24px 32px;background-color:#18181b;color:#ffffff;">
                <h1 style="margin:0;font-size:20px;font-weight:700;">Aarambh Veda CRM</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h2 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#18181b;">You're invited to the CRM team</h2>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#3f3f46;">${safeIntro}</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;border-radius:8px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:14px;line-height:1.6;color:#27272a;">
                      <strong>Email:</strong> ${safeEmail}<br />
                      <strong>Role:</strong> ${safeRole}<br />
                      <strong>Expires:</strong> ${safeExpiry}
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
                  <tr>
                    <td style="border-radius:8px;background-color:#ea580c;">
                      <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">Accept Invitation</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#52525b;">If the button doesn't work, copy and paste this link into your browser:</p>
                <p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all;">
                  <a href="${safeUrl}" style="color:#ea580c;">${safeUrl}</a>
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">This link is single-use and valid only for the invited email address. If you were not expecting this invitation, you can safely ignore this email.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export function getHeader(req: ApiRequest, name: string): string | undefined {
  const headers = req.headers || {};
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

export function getBearerToken(req: ApiRequest): string | null {
  const auth = getHeader(req, "authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export function parseJsonBody(raw: unknown): Record<string, unknown> | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  return typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : null;
}

export function setSecurityHeaders(res: ApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}

export function sendJson(
  res: ApiResponse,
  statusCode: number,
  body: Record<string, unknown>,
) {
  setSecurityHeaders(res);
  res.status(statusCode).json(body);
}

export function mapPostgresErrorToStatus(
  code?: string,
  message?: string,
): number {
  const msg = (message || "").toLowerCase();
  switch (code) {
    case "28000":
      return 401;
    case "42501":
      return 403;
    case "P0002":
      return 404;
    case "23505":
      return 409;
    case "22023":
      if (
        msg.includes("expired") ||
        msg.includes("revoked") ||
        msg.includes("already been accepted") ||
        msg.includes("already been used") ||
        msg.includes("no longer available")
      ) {
        return 410;
      }
      return 400;
    default:
      return 500;
  }
}

export type ServerEnvConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string | null;
  resendApiKey: string;
  resendFromEmail: string;
  appUrl: string | null;
};

export function readServerEnv(): ServerEnvConfig {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
    supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || "").trim(),
    supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim() || null,
    resendApiKey: (process.env.RESEND_API_KEY || "").trim(),
    resendFromEmail: (process.env.RESEND_FROM_EMAIL || "").trim(),
    appUrl: resolveTrustedAppUrl(process.env.APP_URL),
  };
}
