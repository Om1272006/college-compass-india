import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Loader2, LockKeyhole, Mail, UserRound } from "lucide-react";
import logo from "@/assets/logo.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type InviteInfo = { email: string; role: string; expires_at: string };

async function getFunctionError(error: unknown): Promise<{ message: string; code?: string }> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context && typeof (context as Response).clone === "function") {
    try {
      const body = await (context as Response).clone().json();
      return { message: body?.error || body?.message || "The invitation could not be processed.", code: body?.code };
    } catch {
      // Fall through to the SDK error message.
    }
  }
  return { message: error instanceof Error ? error.message : "The invitation could not be processed." };
}

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();
  const { toast } = useToast();
  const { signIn, refreshRoles } = useAuth();
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState("");
  const [existingAccount, setExistingAccount] = useState(false);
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
      const { data, error } = await supabase.functions.invoke("accept-crm-invitation", {
        body: { action: "validate", token },
      });
      if (!active) return;
      if (error) {
        const details = await getFunctionError(error);
        setInviteError(details.message);
      } else {
        setInvite(data as InviteInfo);
      }
      setLoadingInvite(false);
    };
    void loadInvite();
    return () => { active = false; };
  }, [token]);

  const finishSignIn = () => {
    const destination = invite?.role === "admin" || invite?.role === "super_admin"
      ? "/secure-admin/dashboard"
      : "/erp";
    navigate(destination, { replace: true });
  };

  const handleCreateAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      toast({ title: "Enter your full name", description: "Your name is saved to your CRM profile.", variant: "destructive" });
      return;
    }
    if (password.length < 8) {
      toast({ title: "Password is too short", description: "Use at least 8 characters.", variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("accept-crm-invitation", {
        body: { action: "accept", token, fullName: fullName.trim(), password },
      });
      if (error) {
        const details = await getFunctionError(error);
        if (details.code === "account_exists") {
          setExistingAccount(true);
          toast({ title: "Account already exists", description: "Sign in below with that account to finish accepting this invite." });
          return;
        }
        throw new Error(details.message);
      }
      if (!data?.session?.access_token || !data?.session?.refresh_token) {
        throw new Error("Your account was created, but sign-in could not be started. Use the existing-account option to finish.");
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      if (sessionError) throw sessionError;
      toast({ title: "CRM account ready", description: "Your profile is saved and your invitation is accepted." });
      finishSignIn();
    } catch (error) {
      toast({ title: "Could not accept the invitation", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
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
      const { error } = await supabase.functions.invoke("accept-crm-invitation", {
        body: { action: "claim", token },
      });
      if (error) {
        const details = await getFunctionError(error);
        await supabase.auth.signOut();
        throw new Error(details.message);
      }
      await refreshRoles();
      toast({ title: "Invitation accepted", description: "Your account now has CRM access." });
      finishSignIn();
    } catch (error) {
      toast({ title: "Could not accept the invitation", description: error instanceof Error ? error.message : "Check your password and try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md border-border shadow-xl">
        <CardHeader className="items-center text-center pb-3">
          <img src={logo} alt="Aarambh Veda" className="h-14 w-auto object-contain mb-2" />
          <CardTitle className="text-2xl">Join the CRM team</CardTitle>
          <p className="text-sm text-muted-foreground">Set up your account using the invitation from your administrator.</p>
        </CardHeader>
        <CardContent>
          {loadingInvite ? (
            <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground" role="status">
              <Loader2 className="h-5 w-5 animate-spin" /> Checking your invitation...
            </div>
          ) : inviteError || !invite ? (
            <div className="space-y-5 text-center">
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {inviteError || "This invitation link is invalid, expired, or already used."}
              </p>
              <p className="text-sm text-muted-foreground">Ask your administrator to create a fresh invitation link.</p>
              <Button asChild variant="outline" className="w-full"><Link to="/erp/login">Go to CRM sign in</Link></Button>
            </div>
          ) : (
            <>
              <div className="mb-5 rounded-lg bg-muted/60 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium"><Mail className="h-4 w-4 text-primary" /> {invite.email}</div>
                <p className="mt-1 text-muted-foreground">Access: {invite.role === "lead_manager" ? "CRM Team Member" : invite.role}</p>
              </div>
              <form onSubmit={existingAccount ? handleExistingAccount : handleCreateAccount} className="space-y-4">
                {!existingAccount && (
                  <div className="space-y-2">
                    <Label htmlFor="invite-full-name">Full name</Label>
                    <div className="relative">
                      <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input id="invite-full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Enter your full name" className="pl-10" autoComplete="name" required minLength={2} maxLength={100} />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="invite-password">{existingAccount ? "Account password" : "Create a password"}</Label>
                  <div className="relative">
                    <LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input id="invite-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={existingAccount ? "Enter your current password" : "At least 8 characters"} className="pl-10" autoComplete={existingAccount ? "current-password" : "new-password"} required minLength={existingAccount ? 1 : 8} />
                  </div>
                </div>
                {!existingAccount && (
                  <div className="space-y-2">
                    <Label htmlFor="invite-confirm-password">Confirm password</Label>
                    <Input id="invite-confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the password again" autoComplete="new-password" required minLength={8} />
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
                  {submitting ? "Please wait..." : existingAccount ? "Sign in and accept invite" : "Create account and join CRM"}
                </Button>
              </form>
              <button type="button" className="mt-4 w-full text-center text-sm text-primary hover:underline" onClick={() => { setExistingAccount((current) => !current); setPassword(""); setConfirmPassword(""); }}>
                {existingAccount ? "I need to create a new account" : "Already have an account? Sign in to accept this invite"}
              </button>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}