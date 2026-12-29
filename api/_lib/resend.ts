import {
  buildInviteEmailContent,
  buildInviteUrl,
  normalizeEmail,
  type ServerEnvConfig,
} from "./invitationCore.js";

export type ResendResult =
  | { ok: true; emailId: string | null }
  | { ok: false; error: string; status: number };

export async function sendInvitationViaResend(params: {
  config: ServerEnvConfig;
  email: string;
  role: string;
  token: string;
  expiresAt: string;
  invitedByName?: string | null;
}): Promise<ResendResult> {
  if (!params.config.resendApiKey || !params.config.resendFromEmail) {
    return {
      ok: false,
      status: 500,
      error:
        "Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel environment variables.",
    };
  }

  if (!params.config.appUrl) {
    return {
      ok: false,
      status: 500,
      error:
        "Application URL is not configured. Set APP_URL (e.g. https://www.aarambhveda.com) in Vercel environment variables.",
    };
  }

  const recipientEmail = normalizeEmail(params.email);
  const inviteUrl = buildInviteUrl(params.config.appUrl, params.token);
  const { subject, html, text } = buildInviteEmailContent({
    email: recipientEmail,
    role: params.role,
    inviteUrl,
    expiresAt: params.expiresAt,
    invitedByName: params.invitedByName,
  });

  try {
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: params.config.resendFromEmail,
        to: [recipientEmail],
        subject,
        html,
        text,
      }),
    });

    const payload = (await resendRes.json().catch(() => null)) as {
      id?: string;
      message?: string;
      error?: string | { message?: string };
    } | null;

    if (!resendRes.ok) {
      const details =
        payload?.message ||
        (typeof payload?.error === "string"
          ? payload.error
          : payload?.error?.message) ||
        `Resend API returned status ${resendRes.status}.`;
      return {
        ok: false,
        status: 502,
        error: `Could not send invite email: ${details}`,
      };
    }

    return { ok: true, emailId: payload?.id ?? null };
  } catch (err) {
    console.error("Resend network error:", err instanceof Error ? err.message : "unknown");
    return {
      ok: false,
      status: 502,
      error: "Could not reach the email delivery service. Please try again.",
    };
  }
}
