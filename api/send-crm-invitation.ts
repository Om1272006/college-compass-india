import {
  getBearerToken,
  isAdminRole,
  isValidUuid,
  parseJsonBody,
  readServerEnv,
  sendJson,
  setSecurityHeaders,
  type ApiRequest,
  type ApiResponse,
} from "./_lib/invitationCore.js";
import { sendInvitationViaResend } from "./_lib/resend.js";
import {
  authenticateAndLoadRoles,
  callSupabaseRpc,
  fetchInviterDisplayName,
} from "./_lib/supabaseRest.js";

type RotatedInvitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expires_at: string;
  token: string;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === "OPTIONS") {
    setSecurityHeaders(res);
    res.setHeader("Allow", "POST, OPTIONS");
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  const accessToken = getBearerToken(req);
  if (!accessToken) {
    sendJson(res, 401, { error: "Authentication required." });
    return;
  }

  const body = parseJsonBody(req.body);
  const invitationId =
    typeof body?.invitationId === "string" ? body.invitationId.trim() : "";

  if (!isValidUuid(invitationId)) {
    sendJson(res, 400, { error: "Invalid invitation ID." });
    return;
  }

  const config = readServerEnv();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    sendJson(res, 500, {
      error: "Server authentication configuration is incomplete.",
      code: "supabase_not_configured",
    });
    return;
  }

  if (!config.resendApiKey || !config.resendFromEmail) {
    sendJson(res, 500, {
      error:
        "Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel environment variables.",
      code: "email_not_configured",
    });
    return;
  }

  if (!config.appUrl) {
    sendJson(res, 500, {
      error:
        "Application URL is not configured. Set APP_URL (https://www.aarambhveda.com) in Vercel environment variables.",
      code: "app_url_not_configured",
    });
    return;
  }

  try {
    // 1. Verify caller identity via Supabase Auth
    const authResult = await authenticateAndLoadRoles(config, accessToken);
    if (!authResult.ok) {
      sendJson(res, authResult.status, { error: authResult.error });
      return;
    }

    const { caller } = authResult;
    if (!isAdminRole(caller.roles)) {
      sendJson(res, 403, {
        error: "Only administrators can send CRM invitation emails.",
      });
      return;
    }

    // 2. Rotate token & enforce hierarchy/status in Postgres under caller JWT
    const rotateResult = await callSupabaseRpc<RotatedInvitation>(
      config,
      "rotate_crm_invitation_token",
      { _invitation_id: invitationId, _expires_in_days: 7 },
      { bearerToken: caller.accessToken },
    );

    if (!rotateResult.ok) {
      sendJson(res, rotateResult.status, {
        error: rotateResult.message,
        code: rotateResult.code,
      });
      return;
    }

    const invitation = rotateResult.data;
    const invitedByName = await fetchInviterDisplayName(config, caller);

    // 3. Deliver email via Resend strictly using APP_URL
    const emailResult = await sendInvitationViaResend({
      config,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      expiresAt: invitation.expires_at,
      invitedByName,
    });

    // 4. Persist delivery status & audit log
    await callSupabaseRpc(
      config,
      "record_crm_invitation_delivery",
      {
        _invitation_id: invitation.id,
        _delivery_status: emailResult.ok ? "sent" : "failed",
        _resend_email_id: emailResult.ok ? emailResult.emailId : null,
        _error: emailResult.ok ? null : emailResult.error,
      },
      { bearerToken: caller.accessToken },
    );

    if (!emailResult.ok) {
      sendJson(res, emailResult.status, {
        sent: false,
        error: emailResult.error,
        code: "email_send_failed",
      });
      return;
    }

    sendJson(res, 200, {
      sent: true,
      invitationId: invitation.id,
      email: invitation.email,
      expiresAt: invitation.expires_at,
      emailId: emailResult.emailId,
    });
  } catch (err) {
    console.error(
      "send-crm-invitation unexpected error:",
      err instanceof Error ? err.message : "unknown",
    );
    sendJson(res, 500, {
      error: "Could not process the invitation email request.",
    });
  }
}
