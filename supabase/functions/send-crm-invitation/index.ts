import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { isInvitationUsable, normalizeInvitationEmail } from "../accept-crm-invitation/validation.ts";
import { buildInviteEmailContent, buildInviteUrl, isAdminRole, normalizeBaseUrl } from "./helpers.ts";

const requestSchema = z.object({
  invitationId: z.string().uuid(),
  appOrigin: z.string().url().optional(),
}).strict();

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Authentication required." }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "Invalid invitation request." }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const resendFromEmail = Deno.env.get("RESEND_FROM_EMAIL");
  const configuredAppUrl = Deno.env.get("APP_URL");

  if (!url || !serviceRoleKey || !anonKey) {
    console.error("Invitation email service Supabase configuration is incomplete.");
    return json({ error: "Invitation service is temporarily unavailable." }, 500);
  }

  if (!resendApiKey || !resendFromEmail) {
    console.error("Missing RESEND_API_KEY or RESEND_FROM_EMAIL secret.");
    return json({
      error: "Email service is not configured yet. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Supabase secrets.",
      code: "email_not_configured",
    }, 500);
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) {
    return json({ error: "Your session has expired. Please sign in again." }, 401);
  }

  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

  const { data: callerRoles, error: rolesError } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  if (rolesError) {
    console.error("Could not verify caller roles:", rolesError.message);
    return json({ error: "Could not verify administrator permissions." }, 500);
  }

  if (!isAdminRole((callerRoles || []).map((entry) => entry.role))) {
    return json({ error: "Only administrators can send CRM invitation emails." }, 403);
  }

  const { data: invitation, error: invitationError } = await admin
    .from("invitations")
    .select("id, email, token, role, status, expires_at")
    .eq("id", parsed.data.invitationId)
    .maybeSingle();

  if (invitationError) {
    console.error("Invitation lookup failed:", invitationError.message);
    return json({ error: "Could not load the invitation." }, 500);
  }

  if (!invitation) {
    return json({ error: "Invitation not found." }, 404);
  }

  if (!isInvitationUsable(invitation)) {
    return json({ error: "This invitation is expired or already used." }, 410);
  }

  const baseUrl = normalizeBaseUrl(
    parsed.data.appOrigin || req.headers.get("origin"),
    configuredAppUrl,
  );
  if (!baseUrl) {
    return json({ error: "Could not determine the application URL for the invite link." }, 400);
  }

  const { data: inviterProfile } = await admin
    .from("profiles")
    .select("full_name, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const recipientEmail = normalizeInvitationEmail(invitation.email);
  const inviteUrl = buildInviteUrl(baseUrl, invitation.token);
  const { subject, html, text } = buildInviteEmailContent({
    email: recipientEmail,
    role: invitation.role,
    inviteUrl,
    expiresAt: invitation.expires_at,
    invitedByName: inviterProfile?.full_name || inviterProfile?.display_name || null,
  });

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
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

    const resendPayload = await resendResponse.json().catch(() => null);
    if (!resendResponse.ok) {
      const details =
        (resendPayload as { message?: string; error?: string } | null)?.message ||
        (resendPayload as { message?: string; error?: string } | null)?.error ||
        `Resend API returned status ${resendResponse.status}.`;
      console.error("Resend email delivery failed:", details);
      return json({ error: `Could not send invite email: ${details}`, code: "email_send_failed" }, 502);
    }

    return json({
      sent: true,
      email: recipientEmail,
      emailId: (resendPayload as { id?: string } | null)?.id ?? null,
    });
  } catch (error) {
    console.error("Unexpected error while sending invite email:", error);
    return json({ error: "Could not reach the email delivery service. Please try again." }, 502);
  }
});
