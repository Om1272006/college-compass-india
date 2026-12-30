import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  LogOut,
  Mail,
  UserRound,
} from "lucide-react";
import logo from "@/assets/logo.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type InviteInfo = { email: string; role: string; expires_at: string };

const ROLE_LABELS: Record<string, string> = {
  lead_manager: "Employee (CRM Team Member)",
  content_manager: "Content Manager",
  seo_manager: "SEO Manager",
  editor: "Editor",
  admin: "Admin",
  super_admin: "Super Admin",
};

async function callAcceptApi(
  body: Record<string, unknown>,
  accessToken?: string,
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const response = await fetch("/api/accept-invite", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, payload };
}

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") || "").trim();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, signIn, signOut, refreshRoles } = useAuth();

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState("");
  const [existingAccount, setExistingAccount] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadInvite = async () => {
      if (!token) {
        setInviteError("This invitation link is missing its secure code.");
        setLoadingInvite(false);
        return;
      }
      try {
        const result = await callAcceptApi({ action: "validate", token });
        if (!active) return;
        if (!result.ok || !result.payload?.email) {
          setInviteError(
            result.payload?.error ||
              "This invitation link is invalid, expired, or already used.",
          );
        } else {
          setInvite({
            email: result.payload.email,
            role: result.payload.role,
            expires_at: result.payload.expires_at,
          });
        }
      } catch {
        if (!active) return;
        setInviteError(
          "Could not verify your invitation right now. Please try again.",
        );
      } finally {
        if (active) setLoadingInvite(false);
      }
    };
    void loadInvite();
    return () => {
      active = false;
    };
  }, [token]);

  const finishNavigation = (role: string) => {
    const destination =
      role === "admin" || role === "super_admin"
        ? "/secure-admin/dashboard"
        : "/erp";
    navigate(destination, { replace: true });
  };

  const isEmailMatchingCurrentUser = Boolean(
    user?.email &&
      invite?.email &&
      user.email.trim().toLowerCase() === invite.email.trim().toLowerCase(),
  );

  const handleCreateAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!invite) return;

    if (fullName.trim().length < 2) {
      toast({
        title: "Enter your full name",
        description: "Your name is saved to your CRM profile.",
        variant: "destructive",
      });
      return;
    }
    if (password.length < 8) {
      toast({
        title: "Password is too short",
        description: "Use at least 8 characters.",
        variant: "destructive",
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const result = await callAcceptApi({
        action: "accept",
        token,
        fullName: fullName.trim(),
        password,
      });

      if (!result.ok) {
        if (result.payload?.code === "account_exists") {
          setExistingAccount(true);
          toast({
            title: "Account already exists",
            description:
              "Sign in below with that account to finish accepting this invite.",
          });
          return;
        }
        throw new Error(
          result.payload?.error || "Could not accept the invitation.",
        );
      }

      if (result.payload?.needsEmailConfirmation) {
        setNeedsConfirmation(true);
        setExistingAccount(true);
        toast({
          title: "Verify your email",
          description:
            "Check your inbox to verify your email, then sign in below to finish accepting the invitation.",
        });
        return;
      }

      const session = result.payload?.session;
      if (!session?.access_token || !session?.refresh_token) {
        setExistingAccount(true);
        toast({
          title: "Account created",
          description: "Please sign in below to complete your CRM access.",
        });
        return;
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      if (sessionError) throw sessionError;

      toast({
        title: "CRM account ready",
        description: "Your profile is saved and your invitation is accepted.",
      });
      finishNavigation(result.payload?.role || invite.role);
    } catch (error) {
      toast({
        title: "Could not accept the invitation",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimWithCurrentSession = async () => {
    if (!invite) return;
    setSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Please sign in again to accept this invitation.");
      }

      const result = await callAcceptApi(
        { action: "claim", token },
        session.access_token,
      );
      if (!result.ok) {
        throw new Error(
          result.payload?.error || "Could not accept the invitation.",
        );
      }

      await refreshRoles();
      toast({
        title: "Invitation accepted",
        description: "Your account now has CRM access.",
      });
      finishNavigation(result.payload?.role || invite.role);
    } catch (error) {
      toast({
        title: "Could not accept the invitation",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExistingAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!invite) return;
    setSubmitting(true);
    try {
      const { error: signInError } = await signIn(invite.email, password);
      if (signInError) throw signInError;

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Could not establish your session. Please try again.");
      }

      const result = await callAcceptApi(
        { action: "claim", token },
        session.access_token,
      );
      if (!result.ok) {
        await supabase.auth.signOut();
        throw new Error(
          result.payload?.error || "Could not accept the invitation.",
        );
      }

      await refreshRoles();
      toast({
        title: "Invitation accepted",
        description: "Your account now has CRM access.",
      });
      finishNavigation(result.payload?.role || invite.role);
    } catch (error) {
      toast({
        title: "Could not accept the invitation",
        description:
          error instanceof Error
            ? error.message
            : "Check your password and try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md border-border shadow-xl">
        <CardHeader className="items-center text-center pb-3">
          <img
            src={logo}
            alt="Aarambh Veda"
            className="h-14 w-auto object-contain mb-2"
          />
          <CardTitle className="text-2xl">Join the CRM team</CardTitle>
          <p className="text-sm text-muted-foreground">
            Accept your invitation from Aarambh Veda to activate your CRM
            access.
          </p>
        </CardHeader>
        <CardContent>
          {loadingInvite ? (
            <div
              className="flex items-center justify-center gap-2 py-10 text-muted-foreground"
              role="status"
            >
              <Loader2 className="h-5 w-5 animate-spin" /> Checking your
              invitation...
            </div>
          ) : inviteError || !invite ? (
            <div className="space-y-5 text-center">
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {inviteError ||
                  "This invitation link is invalid, expired, or already used."}
              </p>
              <p className="text-sm text-muted-foreground">
                Ask your administrator to send a fresh invitation link.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/erp/login">Go to CRM sign in</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-5 rounded-lg bg-muted/60 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium">
                  <Mail className="h-4 w-4 text-primary" /> {invite.email}
                </div>
                <p className="mt-1 text-muted-foreground">
                  Assigned Role: {ROLE_LABELS[invite.role] || invite.role}
                </p>
              </div>

              {needsConfirmation && (
                <div className="mb-4 rounded-lg border border-green-500/30 bg-green-500/5 p-3 text-sm flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                  <p>
                    We created your account. Please verify your email from the
                    confirmation message, then sign in below to claim this
                    invitation.
                  </p>
                </div>
              )}

              {/* Currently signed in as a DIFFERENT user */}
              {user && !isEmailMatchingCurrentUser ? (
                <div className="space-y-4">
                  <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                    You are currently signed in as{" "}
                    <strong>{user.email}</strong>, which does not match{" "}
                    <strong>{invite.email}</strong>. Sign out first to accept
                    this invitation.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => void signOut()}
                  >
                    <LogOut className="mr-2 h-4 w-4" /> Sign out and continue
                  </Button>
                </div>
              ) : user && isEmailMatchingCurrentUser ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Signed in as <strong>{user.email}</strong>. Click below to
                    activate your assigned CRM access.
                  </p>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={submitting}
                    onClick={() => void handleClaimWithCurrentSession()}
                  >
                    {submitting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="mr-2 h-4 w-4" />
                    )}
                    {submitting ? "Activating..." : "Accept invitation"}
                  </Button>
                </div>
              ) : (
                <>
                  <form
                    onSubmit={
                      existingAccount
                        ? handleExistingAccount
                        : handleCreateAccount
                    }
                    className="space-y-4"
                  >
                    {!existingAccount && (
                      <div className="space-y-2">
                        <Label htmlFor="invite-full-name">Full name</Label>
                        <div className="relative">
                          <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="invite-full-name"
                            value={fullName}
                            onChange={(event) =>
                              setFullName(event.target.value)
                            }
                            placeholder="Enter your full name"
                            className="pl-10"
                            autoComplete="name"
                            required
                            minLength={2}
                            maxLength={100}
                          />
                        </div>
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="invite-password">
                        {existingAccount
                          ? "Account password"
                          : "Create a password"}
                      </Label>
                      <div className="relative">
                        <LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="invite-password"
                          type="password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder={
                            existingAccount
                              ? "Enter your current password"
                              : "At least 8 characters"
                          }
                          className="pl-10"
                          autoComplete={
                            existingAccount
                              ? "current-password"
                              : "new-password"
                          }
                          required
                          minLength={existingAccount ? 1 : 8}
                        />
                      </div>
                    </div>
                    {!existingAccount && (
                      <div className="space-y-2">
                        <Label htmlFor="invite-confirm-password">
                          Confirm password
                        </Label>
                        <Input
                          id="invite-confirm-password"
                          type="password"
                          value={confirmPassword}
                          onChange={(event) =>
                            setConfirmPassword(event.target.value)
                          }
                          placeholder="Enter the password again"
                          autoComplete="new-password"
                          required
                          minLength={8}
                        />
                      </div>
                    )}
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="mr-2 h-4 w-4" />
                      )}
                      {submitting
                        ? "Please wait..."
                        : existingAccount
                          ? "Sign in and accept invite"
                          : "Create account and join CRM"}
                    </Button>
                  </form>
                  <button
                    type="button"
                    className="mt-4 w-full text-center text-sm text-primary hover:underline"
                    onClick={() => {
                      setExistingAccount((current) => !current);
                      setPassword("");
                      setConfirmPassword("");
                    }}
                  >
                    {existingAccount
                      ? "I need to create a new account"
                      : "Already have an account? Sign in to accept this invite"}
                  </button>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
