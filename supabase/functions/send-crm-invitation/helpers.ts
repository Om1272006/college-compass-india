export type InviteEmailParams = {
  email: string;
  role: string;
  inviteUrl: string;
  expiresAt: string;
  invitedByName?: string | null;
};

export type InviteEmailContent = {
  subject: string;
  html: string;
  text: string;
};

const ROLE_LABELS: Record<string, string> = {
  lead_manager: "CRM Team Member",
  admin: "Admin",
  super_admin: "Super Admin",
  content_manager: "Content Manager",
  seo_manager: "SEO Manager",
  editor: "Editor",
};

export function isAdminRole(roles: string[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin");
}

export function formatInviteRoleLabel(role: string): string {
  return ROLE_LABELS[role] || role.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeBaseUrl(
  _requestOrigin: string | null | undefined,
  configuredAppUrl?: string | null,
): string | null {
  // Strictly trust configured APP_URL only; never trust request Origin/Referer/client URLs.
  if (!configuredAppUrl) return null;
  try {
    const parsed = new URL(configuredAppUrl.trim());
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

export function buildInviteUrl(baseUrl: string, token: string): string {
  const url = new URL("/erp/accept-invite", baseUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

export function buildInviteEmailContent(params: InviteEmailParams): InviteEmailContent {
  const roleLabel = formatInviteRoleLabel(params.role);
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
    ? `${inviter} has invited you to join the Aarambh Veda CRM as a ${roleLabel}.`
    : `You have been invited to join the Aarambh Veda CRM as a ${roleLabel}.`;

  const text = [
    introText,
    "",
    "Use the link below to set your password and activate your account:",
    params.inviteUrl,
    "",
    `Invited email: ${params.email}`,
    `Role: ${roleLabel}`,
    `This invitation expires on ${formattedExpiry}.`,
    "",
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
                <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">If you were not expecting this invitation, you can safely ignore this email.</p>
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
