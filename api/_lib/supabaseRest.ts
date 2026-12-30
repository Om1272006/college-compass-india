import {
  mapPostgresErrorToStatus,
  type ServerEnvConfig,
} from "./invitationCore.js";

export type AuthenticatedCaller = {
  userId: string;
  email: string;
  emailConfirmedAt: string | null;
  roles: string[];
  accessToken: string;
};

export type RpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code?: string; message: string };

export function buildSupabaseHeaders(
  apiKey: string,
  bearerToken: string,
): Record<string, string> {
  return {
    apikey: apiKey,
    Authorization: `Bearer ${bearerToken}`,
    "Content-Type": "application/json",
  };
}

export async function authenticateAndLoadRoles(
  config: ServerEnvConfig,
  accessToken: string,
): Promise<
  | { ok: true; caller: AuthenticatedCaller }
  | { ok: false; status: number; error: string }
> {
  const headers = buildSupabaseHeaders(config.supabaseAnonKey, accessToken);

  const userRes = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
    method: "GET",
    headers,
  });

  if (!userRes.ok) {
    return {
      ok: false,
      status: 401,
      error: "Authentication failed or session expired. Please sign in again.",
    };
  }

  const user = (await userRes.json().catch(() => null)) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
  } | null;

  if (!user?.id || !user?.email) {
    return {
      ok: false,
      status: 401,
      error: "Could not verify signed-in user.",
    };
  }

  const rolesRes = await fetch(
    `${config.supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`,
    { method: "GET", headers },
  );

  if (!rolesRes.ok) {
    return {
      ok: false,
      status: 500,
      error: "Could not verify account permissions.",
    };
  }

  const rolesPayload = (await rolesRes.json().catch(() => [])) as Array<{
    role?: string;
  }>;
  const roles = rolesPayload
    .map((entry) => entry.role)
    .filter((role): role is string => typeof role === "string");

  return {
    ok: true,
    caller: {
      userId: user.id,
      email: user.email.trim().toLowerCase(),
      emailConfirmedAt: user.email_confirmed_at || null,
      roles,
      accessToken,
    },
  };
}

export async function callSupabaseRpc<T>(
  config: ServerEnvConfig,
  functionName: string,
  args: Record<string, unknown>,
  options?: { bearerToken?: string; useServiceRole?: boolean },
): Promise<RpcResult<T>> {
  const apiKey =
    options?.useServiceRole && config.supabaseServiceRoleKey
      ? config.supabaseServiceRoleKey
      : config.supabaseAnonKey;
  const bearer =
    options?.bearerToken ||
    (options?.useServiceRole && config.supabaseServiceRoleKey
      ? config.supabaseServiceRoleKey
      : config.supabaseAnonKey);

  const response = await fetch(
    `${config.supabaseUrl}/rest/v1/rpc/${encodeURIComponent(functionName)}`,
    {
      method: "POST",
      headers: buildSupabaseHeaders(apiKey, bearer),
      body: JSON.stringify(args),
    },
  );

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const errObj = payload as { code?: string; message?: string; details?: string } | null;
    const message = errObj?.message || "Database operation failed.";
    const status = mapPostgresErrorToStatus(errObj?.code, message);
    return { ok: false, status, code: errObj?.code, message };
  }

  return { ok: true, data: payload as T };
}

export async function fetchInviterDisplayName(
  config: ServerEnvConfig,
  caller: AuthenticatedCaller,
): Promise<string | null> {
  try {
    const res = await fetch(
      `${config.supabaseUrl}/rest/v1/profiles?user_id=eq.${encodeURIComponent(caller.userId)}&select=full_name,display_name`,
      {
        method: "GET",
        headers: buildSupabaseHeaders(config.supabaseAnonKey, caller.accessToken),
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as Array<{
      full_name?: string | null;
      display_name?: string | null;
    }>;
    return rows[0]?.full_name || rows[0]?.display_name || null;
  } catch {
    return null;
  }
}
