import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { invitationEmailMatches, isInvitationUsable, normalizeInvitationEmail } from "./validation.ts";

const tokenField = z.string().regex(/^[a-f0-9]{64}$/i);
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("validate"), token: tokenField }).strict(),
  z.object({ action: z.literal("accept"), token: tokenField, fullName: z.string().trim().min(2).max(100), password: z.string().min(8).max(128) }).strict(),
  z.object({ action: z.literal("claim"), token: tokenField }).strict(),
]);

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Check the invitation details and try again." }, 400);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceRoleKey || !anonKey) {
    console.error("Invitation service configuration is incomplete.");
    return json({ error: "Invitation service is temporarily unavailable." }, 500);
  }

  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const getInvitation = async (token: string) => {
    const { data, error } = await admin
      .from("invitations")
      .select("id, email, role, status, expires_at")
      .eq("token", token)
      .maybeSingle();
    if (error) {
      console.error("Invitation lookup failed:", error.message);
      throw new Error("Invitation service is temporarily unavailable.");
    }
    return data;
  };

  try {
    const input = parsed.data;
    const invitation = await getInvitation(input.token);
    if (!invitation || !isInvitationUsable(invitation)) {
      return json({ error: "This invitation link is invalid, expired, or already used." }, 410);
    }

    if (input.action === "validate") {
      return json({ email: invitation.email, role: invitation.role, expires_at: invitation.expires_at });
    }

    if (input.action === "claim") {
      const authorization = req.headers.get("Authorization");
      if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign in with the invited email to accept this link." }, 401);
      const userClient = createClient(url, anonKey, {
        global: { headers: { Authorization: authorization } },
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: { user }, error: userError } = await userClient.auth.getUser();
      if (userError || !user?.email) return json({ error: "Your sign-in has expired. Sign in again to accept this invitation." }, 401);
      if (!user.email_confirmed_at || !invitationEmailMatches(invitation.email, user.email)) {
        return json({ error: "Sign in with the verified email address this invitation was sent to." }, 403);
      }

      const { error: roleError } = await admin.from("user_roles").upsert(
        { user_id: user.id, role: invitation.role },
        { onConflict: "user_id,role" },
      );
      if (roleError) {
        console.error("Could not assign invited CRM role:", roleError.message);
        return json({ error: "We could not finish assigning CRM access. Please retry the invitation." }, 500);
      }
      const { data: accepted, error: acceptError } = await admin
        .from("invitations")
        .update({ status: "accepted", accepted_at: new Date().toISOString() })
        .eq("id", invitation.id)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .select("id")
        .maybeSingle();
      if (acceptError || !accepted) {
        console.error("Could not mark CRM invitation accepted:", acceptError?.message || "Invitation no longer pending");
        return json({ error: "This invitation was already used or expired. Ask your administrator for a new link." }, 410);
      }
      return json({ role: invitation.role });
    }

    const normalizedEmail = normalizeInvitationEmail(invitation.email);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: { display_name: input.fullName, full_name: input.fullName },
    });
    if (createError || !created.user) {
      const message = createError?.message || "Account creation failed.";
      const code = (createError as { code?: string } | null)?.code;
      if (code === "email_exists" || /already (registered|exists)/i.test(message)) {
        return json({ error: "This email already has an account. Sign in below to accept the invite.", code: "account_exists" }, 409);
      }
      console.error("CRM invite account creation failed:", message);
      return json({ error: "We could not create the account. Check the details and try again." }, 400);
    }

    const rollbackNewUser = async () => {
      const { error } = await admin.auth.admin.deleteUser(created.user.id);
      if (error) console.error("Could not clean up incomplete invited account:", error.message);
    };

    const { error: profileError } = await admin.from("profiles").upsert({
      user_id: created.user.id,
      email: normalizedEmail,
      display_name: input.fullName,
      full_name: input.fullName,
    }, { onConflict: "user_id" });
    if (profileError) {
      console.error("Could not save invited user profile:", profileError.message);
      await rollbackNewUser();
      return json({ error: "We could not save your profile. Please retry the invitation." }, 500);
    }

    const { error: roleError } = await admin.from("user_roles").upsert(
      { user_id: created.user.id, role: invitation.role },
      { onConflict: "user_id,role" },
    );
    if (roleError) {
      console.error("Could not assign invited CRM role:", roleError.message);
      await rollbackNewUser();
      return json({ error: "We could not finish assigning CRM access. Please retry the invitation." }, 500);
    }

    const signInClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: signedIn, error: signInError } = await signInClient.auth.signInWithPassword({
      email: normalizedEmail,
      password: input.password,
    });
    if (signInError || !signedIn.session) {
      console.error("New invited account sign-in failed:", signInError?.message || "No session returned");
      return json({ error: "Account created. Sign in below to finish accepting this invitation.", code: "account_exists" }, 409);
    }

    const { data: accepted, error: acceptError } = await admin
      .from("invitations")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", invitation.id)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle();
    if (acceptError || !accepted) {
      console.error("Could not mark CRM invitation accepted:", acceptError?.message || "Invitation no longer pending");
      return json({ error: "Your account is ready, but this invitation is no longer available. Ask the administrator to confirm access." }, 409);
    }

    return json({
      role: invitation.role,
      session: {
        access_token: signedIn.session.access_token,
        refresh_token: signedIn.session.refresh_token,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invitation service is temporarily unavailable.";
    return json({ error: message }, 500);
  }
});