import {
  getBearerToken,
  parseJsonBody,
  readServerEnv,
  sendJson,
  setSecurityHeaders,
  UUID_REGEX,
  type ApiRequest,
  type ApiResponse,
} from "./_lib/invitationCore.js";
import {
  authenticateAndLoadRoles,
} from "./_lib/supabaseRest.js";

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

  const body = parseJsonBody(req.body);
  const userId = typeof body?.userId === "string" ? body.userId.trim() : "";

  if (!userId || !UUID_REGEX.test(userId)) {
    sendJson(res, 400, { error: "A valid User ID is required." });
    return;
  }

  const config = readServerEnv();
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
    sendJson(res, 500, {
      error: "Server authentication configuration is incomplete. Set SUPABASE_SERVICE_ROLE_KEY.",
      code: "supabase_not_configured",
    });
    return;
  }

  try {
    // Verify caller is super admin
    const accessToken = getBearerToken(req);
    if (!accessToken) {
      sendJson(res, 401, { error: "Authentication required." });
      return;
    }

    const authResult = await authenticateAndLoadRoles(config, accessToken);
    if (!authResult.ok) {
      sendJson(res, authResult.status, { error: authResult.error });
      return;
    }

    const { caller } = authResult;
    if (!caller.roles.includes("super_admin")) {
      sendJson(res, 403, {
        error: "Only Super Admins can revoke user sessions.",
      });
      return;
    }

    // Use the Supabase service role key to revoke all refresh tokens for the user
    // This effectively ends all active sessions for that user
    const revokeRes = await fetch(`${config.supabaseUrl}/auth/v1/admin/revokeRefreshTokens/${userId}`, {
      method: "POST",
      headers: {
        "apikey": config.supabaseServiceRoleKey,
        "Authorization": `Bearer ${config.supabaseServiceRoleKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!revokeRes.ok) {
      const errPayload = await revokeRes.json().catch(() => ({}));
      console.error("Supabase revoke error:", errPayload);
      sendJson(res, revokeRes.status, {
        error: "Could not revoke user sessions. The user may not exist or sessions may already be revoked.",
        code: "session_revoke_failed",
      });
      return;
    }

    sendJson(res, 200, { success: true });
  } catch (err) {
    console.error("revoke-user-sessions unexpected error:", err);
    sendJson(res, 500, {
      error: "Could not process the session revocation request.",
    });
  }
}