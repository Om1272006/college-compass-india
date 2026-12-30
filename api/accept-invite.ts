import {
  buildInviteUrl,
  getBearerToken,
  isValidInviteToken,
  normalizeEmail,
  parseJsonBody,
  readServerEnv,
  sendJson,
  setSecurityHeaders,
  type ApiRequest,
  type ApiResponse,
} from "./_lib/invitationCore.js";
import { buildSupabaseHeaders, callSupabaseRpc } from "./_lib/supabaseRest.js";

type ValidateRpcResponse = {
  valid: boolean;
  email?: string;
  role?: string;
  expires_at?: string;
  code?: string;
  error?: string;
};

type ClaimRpcResponse = {
  accepted: boolean;
  email: string;
  role: string;
};

function mapValidationStatus(code?: string): number {
  switch (code) {
    case "invalid_token":
      return 400;
    case "not_found":
      return 404;
    case "expired":
    case "already_used":
    case "revoked":
      return 410;
    default:
      return 400;
  }
}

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
  const action = typeof body?.action === "string" ? body.action.trim() : "";
  const token = typeof body?.token === "string" ? body.token.trim().toLowerCase() : "";

  if (action !== "validate" && action !== "accept" && action !== "claim") {
    sendJson(res, 400, { error: "Unsupported invitation action." });
    return;
  }

  if (!isValidInviteToken(token)) {
    sendJson(res, 400, {
      error: "This invitation link is invalid.",
      code: "invalid_token",
    });
    return;
  }

  const config = readServerEnv();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    sendJson(res, 500, {
      error: "Invitation service is temporarily unavailable.",
      code: "supabase_not_configured",
    });
    return;
  }

  try {
    // 1. Validate token via SECURITY DEFINER RPC (hashes token in Postgres)
    if (action === "validate") {
      const validateResult = await callSupabaseRpc<ValidateRpcResponse>(
        config,
        "validate_crm_invitation",
        { _token: token },
      );

      if (!validateResult.ok) {
        sendJson(res, validateResult.status, { error: validateResult.message });
        return;
      }

      const validation = validateResult.data;
      if (!validation?.valid) {
        sendJson(res, mapValidationStatus(validation?.code), {
          error:
            validation?.error ||
            "This invitation link is invalid, expired, or already used.",
          code: validation?.code || "invalid_token",
        });
        return;
      }

      sendJson(res, 200, {
        valid: true,
        email: validation.email,
        role: validation.role,
        expires_at: validation.expires_at,
      });
      return;
    }

    // 2. Claim invitation for an existing authenticated user
    if (action === "claim") {
      const accessToken = getBearerToken(req);
      if (!accessToken) {
        sendJson(res, 401, {
          error: "Please sign in with the invited email to accept this invitation.",
        });
        return;
      }

      const claimResult = await callSupabaseRpc<ClaimRpcResponse>(
        config,
        "claim_crm_invitation",
        { _token: token },
        { bearerToken: accessToken },
      );

      if (!claimResult.ok) {
        sendJson(res, claimResult.status, {
          error: claimResult.message,
          code: claimResult.code,
        });
        return;
      }

      sendJson(res, 200, {
        accepted: true,
        email: claimResult.data.email,
        role: claimResult.data.role,
      });
      return;
    }

    // 3. Accept invitation for a NEW user (create account, assign role, mark accepted)
    const fullName =
      typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (fullName.length < 2 || fullName.length > 100) {
      sendJson(res, 400, { error: "Full name must be between 2 and 100 characters." });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      sendJson(res, 400, { error: "Password must be between 8 and 128 characters." });
      return;
    }

    // Validate token BEFORE creating any Auth account
    const precheck = await callSupabaseRpc<ValidateRpcResponse>(
      config,
      "validate_crm_invitation",
      { _token: token },
    );

    if (!precheck.ok) {
      sendJson(res, precheck.status, { error: precheck.message });
      return;
    }

    if (!precheck.data?.valid || !precheck.data.email || !precheck.data.role) {
      sendJson(res, mapValidationStatus(precheck.data?.code), {
        error:
          precheck.data?.error ||
          "This invitation link is invalid, expired, or already used.",
        code: precheck.data?.code || "invalid_token",
      });
      return;
    }

    const invitedEmail = normalizeEmail(precheck.data.email);

    // Path A: Optional server-side SUPABASE_SERVICE_ROLE_KEY is configured —
    // creates an email-confirmed user directly (since clicking the emailed token verifies ownership).
    if (config.supabaseServiceRoleKey) {
      const adminHeaders = buildSupabaseHeaders(
        config.supabaseServiceRoleKey,
        config.supabaseServiceRoleKey,
      );

      const createRes = await fetch(`${config.supabaseUrl}/auth/v1/admin/users`, {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          email: invitedEmail,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName, display_name: fullName },
        }),
      });

      const createPayload = (await createRes.json().catch(() => null)) as {
        id?: string;
        code?: string;
        msg?: string;
        message?: string;
        error?: string;
      } | null;

      if (!createRes.ok || !createPayload?.id) {
        const message =
          createPayload?.msg ||
          createPayload?.message ||
          createPayload?.error ||
          "Could not create account.";
        if (
          createPayload?.code === "email_exists" ||
          /already (registered|exists)/i.test(message)
        ) {
          sendJson(res, 409, {
            error:
              "An account with this email already exists. Sign in below to accept this invitation.",
            code: "account_exists",
          });
          return;
        }
        sendJson(res, 400, { error: message });
        return;
      }

      const newUserId = createPayload.id;
      const rollbackUser = async () => {
        await fetch(
          `${config.supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(newUserId)}`,
          { method: "DELETE", headers: adminHeaders },
        ).catch(() => {});
      };

      // Sign in as the newly created user so claim_crm_invitation runs atomically with verified auth.uid()
      const loginRes = await fetch(
        `${config.supabaseUrl}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: buildSupabaseHeaders(
            config.supabaseAnonKey,
            config.supabaseAnonKey,
          ),
          body: JSON.stringify({ email: invitedEmail, password }),
        },
      );

      const loginPayload = (await loginRes.json().catch(() => null)) as {
        access_token?: string;
        refresh_token?: string;
      } | null;

      if (!loginRes.ok || !loginPayload?.access_token) {
        sendJson(res, 409, {
          error:
            "Account created. Please sign in with your password to finish accepting the invitation.",
          code: "account_exists",
        });
        return;
      }

      const claimResult = await callSupabaseRpc<ClaimRpcResponse>(
        config,
        "claim_crm_invitation",
        { _token: token },
        { bearerToken: loginPayload.access_token },
      );

      if (!claimResult.ok) {
        await rollbackUser();
        sendJson(res, claimResult.status, {
          error: claimResult.message,
          code: claimResult.code,
        });
        return;
      }

      // Ensure full_name/display_name are persisted cleanly on profile
      await fetch(
        `${config.supabaseUrl}/rest/v1/profiles?user_id=eq.${encodeURIComponent(newUserId)}`,
        {
          method: "PATCH",
          headers: adminHeaders,
          body: JSON.stringify({
            full_name: fullName,
            display_name: fullName,
            is_active: true,
          }),
        },
      ).catch(() => {});

      sendJson(res, 200, {
        accepted: true,
        email: claimResult.data.email,
        role: claimResult.data.role,
        session: {
          access_token: loginPayload.access_token,
          refresh_token: loginPayload.refresh_token,
        },
      });
      return;
    }

    // Path B: Standard anon signup + atomic claim_crm_invitation RPC (no service-role key needed!)
    const redirectTo = config.appUrl
      ? buildInviteUrl(config.appUrl, token)
      : undefined;
    const signupUrl = redirectTo
      ? `${config.supabaseUrl}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`
      : `${config.supabaseUrl}/auth/v1/signup`;

    const signupRes = await fetch(signupUrl, {
      method: "POST",
      headers: buildSupabaseHeaders(config.supabaseAnonKey, config.supabaseAnonKey),
      body: JSON.stringify({
        email: invitedEmail,
        password,
        data: { full_name: fullName, display_name: fullName },
      }),
    });

    const signupPayload = (await signupRes.json().catch(() => null)) as {
      access_token?: string;
      refresh_token?: string;
      user?: { id?: string; identities?: unknown[] };
      session?: { access_token?: string; refresh_token?: string } | null;
      msg?: string;
      message?: string;
      error?: string;
      code?: string;
    } | null;

    if (!signupRes.ok) {
      const message =
        signupPayload?.msg ||
        signupPayload?.message ||
        signupPayload?.error ||
        "Could not create account.";
      if (
        signupPayload?.code === "user_already_exists" ||
        signupPayload?.code === "email_exists" ||
        /already (registered|exists)/i.test(message)
      ) {
        sendJson(res, 409, {
          error:
            "An account with this email already exists. Sign in below to accept this invitation.",
          code: "account_exists",
        });
        return;
      }
      sendJson(res, 400, { error: message });
      return;
    }

    // Supabase returns empty identities array when email already exists with email confirmation enabled
    if (
      Array.isArray(signupPayload?.user?.identities) &&
      signupPayload.user.identities.length === 0
    ) {
      sendJson(res, 409, {
        error:
          "An account with this email already exists. Sign in below to accept this invitation.",
        code: "account_exists",
      });
      return;
    }

    const sessionAccessToken =
      signupPayload?.session?.access_token || signupPayload?.access_token || null;
    const sessionRefreshToken =
      signupPayload?.session?.refresh_token || signupPayload?.refresh_token || null;

    if (!sessionAccessToken) {
      sendJson(res, 202, {
        needsEmailConfirmation: true,
        email: invitedEmail,
        role: precheck.data.role,
        message:
          "Account created. Please verify your email address, then sign in on this page to complete your invitation.",
      });
      return;
    }

    const claimResult = await callSupabaseRpc<ClaimRpcResponse>(
      config,
      "claim_crm_invitation",
      { _token: token },
      { bearerToken: sessionAccessToken },
    );

    if (!claimResult.ok) {
      sendJson(res, claimResult.status, {
        error: claimResult.message,
        code: claimResult.code,
      });
      return;
    }

    sendJson(res, 200, {
      accepted: true,
      email: claimResult.data.email,
      role: claimResult.data.role,
      session: {
        access_token: sessionAccessToken,
        refresh_token: sessionRefreshToken,
      },
    });
  } catch (err) {
    console.error(
      "accept-invite unexpected error:",
      err instanceof Error ? err.message : "unknown",
    );
    sendJson(res, 500, { error: "Could not process the invitation." });
  }
}
