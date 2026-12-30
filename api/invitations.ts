import {
  canAssignRole,
  getBearerToken,
  isAdminRole,
  isValidEmail,
  isValidUuid,
  normalizeEmail,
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

type CreatedInvitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expires_at: string;
  email_delivery_status: string;
  created_at: string;
  token: string;
};

type InvitationSummary = {
  id: string;
  email: string;
  role: string;
  status: string;
  effective_status: string;
  invited_by: string | null;
  invited_by_name: string | null;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  revoked_at: string | null;
  email_delivery_status: string;
  email_sent_at: string | null;
  email_error: string | null;
  resend_email_id: string | null;
  created_at: string;
  updated_at: string;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === "OPTIONS") {
    setSecurityHeaders(res);
    res.setHeader("Allow", "GET, POST, PATCH, OPTIONS");
    res.status(204).end();
    return;
  }

  if (req.method !== "GET" && req.method !== "POST" && req.method !== "PATCH") {
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  const accessToken = getBearerToken(req);
  if (!accessToken) {
    sendJson(res, 401, { error: "Authentication required." });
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

  try {
    // Verify caller identity and trusted DB roles
    const authResult = await authenticateAndLoadRoles(config, accessToken);
    if (!authResult.ok) {
      sendJson(res, authResult.status, { error: authResult.error });
      return;
    }

    const { caller } = authResult;
    if (!isAdminRole(caller.roles)) {
      sendJson(res, 403, {
        error: "Only administrators can manage CRM invitations.",
      });
      return;
    }

    // GET: List invitations (tokens are never returned)
    if (req.method === "GET") {
      const listResult = await callSupabaseRpc<InvitationSummary[]>(
        config,
        "list_crm_invitations",
        {},
        { bearerToken: caller.accessToken },
      );
      if (!listResult.ok) {
        sendJson(res, listResult.status, { error: listResult.message });
        return;
      }
      sendJson(res, 200, { invitations: listResult.data || [] });
      return;
    }

    // PATCH: Revoke invitation
    if (req.method === "PATCH") {
      const body = parseJsonBody(req.body);
      const action = typeof body?.action === "string" ? body.action.trim() : "";
      const invitationId =
        typeof body?.invitationId === "string" ? body.invitationId.trim() : "";

      if (action !== "revoke") {
        sendJson(res, 400, { error: "Unsupported action." });
        return;
      }

      if (!isValidUuid(invitationId)) {
        sendJson(res, 400, { error: "Invalid invitation ID." });
        return;
      }

      const revokeResult = await callSupabaseRpc<Record<string, unknown>>(
        config,
        "revoke_crm_invitation",
        { _invitation_id: invitationId },
        { bearerToken: caller.accessToken },
      );

      if (!revokeResult.ok) {
        sendJson(res, revokeResult.status, {
          error: revokeResult.message,
          code: revokeResult.code,
        });
        return;
      }

      sendJson(res, 200, { revoked: true, invitation: revokeResult.data });
      return;
    }

    // POST: Create invitation + send email via Resend
    const body = parseJsonBody(req.body);
    const rawEmail = typeof body?.email === "string" ? body.email : "";
    const role = typeof body?.role === "string" ? body.role.trim() : "";
    const rawDays = typeof body?.expiresInDays === "number" ? body.expiresInDays : 7;
    const expiresInDays = Number.isFinite(rawDays)
      ? Math.min(Math.max(Math.trunc(rawDays), 1), 30)
      : 7;

    if (!isValidEmail(rawEmail)) {
      sendJson(res, 400, { error: "Please enter a valid email address." });
      return;
    }

    const email = normalizeEmail(rawEmail);

    if (email === caller.email) {
      sendJson(res, 403, {
        error: "You cannot send an invitation to your own email address.",
      });
      return;
    }

    if (!canAssignRole(caller.roles, role)) {
      sendJson(res, 403, {
        error:
          role === "super_admin"
            ? "Only Super Admins can invite another Super Admin."
            : "You are not authorized to invite this role.",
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

    if (!config.resendApiKey || !config.resendFromEmail) {
      sendJson(res, 500, {
        error:
          "Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel environment variables.",
        code: "email_not_configured",
      });
      return;
    }

    const createResult = await callSupabaseRpc<CreatedInvitation>(
      config,
      "create_crm_invitation",
      {
        _email: email,
        _role: role,
        _expires_in_days: expiresInDays,
      },
      { bearerToken: caller.accessToken },
    );

    if (!createResult.ok) {
      sendJson(res, createResult.status, {
        error: createResult.message,
        code: createResult.code,
      });
      return;
    }

    const created = createResult.data;
    const invitedByName = await fetchInviterDisplayName(config, caller);

    // Send email ONLY after authorization & DB creation succeed
    const emailResult = await sendInvitationViaResend({
      config,
      email: created.email,
      role: created.role,
      token: created.token,
      expiresAt: created.expires_at,
      invitedByName,
    });

    await callSupabaseRpc(
      config,
      "record_crm_invitation_delivery",
      {
        _invitation_id: created.id,
        _delivery_status: emailResult.ok ? "sent" : "failed",
        _resend_email_id: emailResult.ok ? emailResult.emailId : null,
        _error: emailResult.ok ? null : emailResult.error,
      },
      { bearerToken: caller.accessToken },
    );

    // Never return raw token in response body
    const safeInvitation = {
      id: created.id,
      email: created.email,
      role: created.role,
      status: created.status,
      effective_status: created.status,
      expires_at: created.expires_at,
      created_at: created.created_at,
      email_delivery_status: emailResult.ok ? "sent" : "failed",
      email_error: emailResult.ok ? null : emailResult.error,
    };

    if (!emailResult.ok) {
      sendJson(res, emailResult.status, {
        created: true,
        sent: false,
        invitation: safeInvitation,
        error: emailResult.error,
        code: "email_send_failed",
      });
      return;
    }

    sendJson(res, 201, {
      created: true,
      sent: true,
      emailId: emailResult.emailId,
      invitation: safeInvitation,
    });
  } catch (err) {
    console.error(
      "invitations API unexpected error:",
      err instanceof Error ? err.message : "unknown",
    );
    sendJson(res, 500, {
      error: "Could not process the invitation request.",
    });
  }
}
