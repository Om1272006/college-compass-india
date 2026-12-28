const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROLE_LABELS: Record<string, string> = {
  lead_manager: "CRM Team Member",
  admin: "Admin",
  super_admin: "Super Admin",
  content_manager: "Content Manager",
  seo_manager: "SEO Manager",
  editor: "Editor",
};

type ApiRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: Record<string, unknown>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
};

function getHeader(req: ApiRequest, name: string): string | undefined {
  const headers = req.headers || {};
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRoleLabel(role: string): string {
  return ROLE_LABELS[role] || role.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function normalizeBaseUrl(requestOrigin?: string | null, configuredAppUrl?: string | null): string | null {
  for (const candidate of [configuredAppUrl, requestOrigin]) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate.trim());
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Try next candidate.
    }
  }
  return null;
}

function isInvitationUsable(invitation: { status?: string; expires_at?: string }, now = Date.now()): boolean {
  const expiresAt = Date.parse(invitation.expires_at || "");
  return invitation.status === "pending" && Number.isFinite(expiresAt) && expiresAt > now;
}

function buildInviteEmail(params: {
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

function parseBody(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return typeof raw === "object" ? (raw as Record<string, unknown>) : null;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST, OPTIONS");
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  const authorization = getHeader(req, "authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = parseBody(req.body);
  const invitationId = typeof body?.invitationId === "string" ? body.invitationId.trim() : "";
  const appOrigin = typeof body?.appOrigin === "string" ? body.appOrigin : undefined;

  if (!UUID_REGEX.test(invitationId)) {
    res.status(400).json({ error: "Invalid invitation ID." });
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
  const resendApiKey = process.env.RESEND_API_KEY || "";
  const resendFromEmail = process.env.RESEND_FROM_EMAIL || "";
  const configuredAppUrl = process.env.APP_URL || "";

  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(500).json({
      error: "Supabase URL or anon key is missing in Vercel environment variables.",
      code: "supabase_not_configured",
    });
    return;
  }

  if (!resendApiKey || !resendFromEmail) {
    res.status(500).json({
      error: "Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel environment variables.",
      code: "email_not_configured",
    });
    return;
  }

  const authHeaders = {
    apikey: supabaseAnonKey,
    Authorization: authorization,
  };

  try {
    // 1. Validate caller JWT against Supabase Auth (no service role key needed).
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: authHeaders });
    if (!userRes.ok) {
      res.status(401).json({ error: "Your session has expired. Please sign in again." });
      return;
    }
    const user = (await userRes.json()) as { id?: string };
    if (!user?.id) {
      res.status(401).json({ error: "Could not verify signed-in user." });
      return;
    }

    // 2. Verify caller holds admin or super_admin role under RLS.
    const rolesRes = await fetch(
      `${supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`,
      { headers: authHeaders },
    );
    if (!rolesRes.ok) {
      res.status(500).json({ error: "Could not verify administrator permissions." });
      return;
    }
    const rolesData = (await rolesRes.json()) as Array<{ role: string }>;
    const roles = rolesData.map((r) => r.role);
    if (!roles.includes("admin") && !roles.includes("super_admin")) {
      res.status(403).json({ error: "Only administrators can send CRM invitation emails." });
      return;
    }

    // 3. Load invitation under caller's JWT (RLS ensures only admins can read invitations).
    const invRes = await fetch(
      `${supabaseUrl}/rest/v1/invitations?id=eq.${encodeURIComponent(invitationId)}&select=id,email,token,role,status,expires_at`,
      { headers: authHeaders },
    );
    if (!invRes.ok) {
      res.status(500).json({ error: "Could not load the invitation." });
      return;
    }
    const invitations = (await invRes.json()) as Array<{
      id: string;
      email: string;
      token: string;
      role: string;
      status: string;
      expires_at: string;
    }>;
    const invitation = invitations[0];
    if (!invitation) {
      res.status(404).json({ error: "Invitation not found." });
      return;
    }
    if (!isInvitationUsable(invitation)) {
      res.status(410).json({ error: "This invitation is expired or already used." });
      return;
    }

    // 4. Resolve invite base URL and optional inviter display name.
    const baseUrl = normalizeBaseUrl(appOrigin || getHeader(req, "origin"), configuredAppUrl);
    if (!baseUrl) {
      res.status(400).json({ error: "Could not determine the application URL for the invite link." });
      return;
    }

    let invitedByName: string | null = null;
    try {
      const profileRes = await fetch(
        `${supabaseUrl}/rest/v1/profiles?user_id=eq.${encodeURIComponent(user.id)}&select=full_name,display_name`,
        { headers: authHeaders },
      );
      if (profileRes.ok) {
        const profiles = (await profileRes.json()) as Array<{ full_name?: string | null; display_name?: string | null }>;
        invitedByName = profiles[0]?.full_name || profiles[0]?.display_name || null;
      }
    } catch {
      // Optional nicety — continue without inviter name.
    }

    const inviteUrlObj = new URL("/erp/accept-invite", baseUrl);
    inviteUrlObj.searchParams.set("token", invitation.token);
    const recipientEmail = invitation.email.trim().toLowerCase();

    const { subject, html, text } = buildInviteEmail({
      email: recipientEmail,
      role: invitation.role,
      inviteUrl: inviteUrlObj.toString(),
      expiresAt: invitation.expires_at,
      invitedByName,
    });

    // 5. Send email via Resend API.
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [recipientEmail],
        subject,
        html,
        text,
      }),
    });

    const resendPayload = (await resendRes.json().catch(() => null)) as {
      id?: string;
      message?: string;
      error?: string;
    } | null;

    if (!resendRes.ok) {
      const details = resendPayload?.message || resendPayload?.error || `Resend API returned status ${resendRes.status}.`;
      res.status(502).json({ error: `Could not send invite email: ${details}`, code: "email_send_failed" });
      return;
    }

    res.status(200).json({
      sent: true,
      email: recipientEmail,
      emailId: resendPayload?.id ?? null,
    });
  } catch (err) {
    console.error("Invite email error:", err);
    res.status(502).json({ error: "Could not reach the email delivery service. Please try again." });
  }
}
