import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus, Copy, Check, Trash2, Mail, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

type CreatedInvitation = {
  id: string;
  token: string;
  email: string;
  expires_at: string;
  emailSent: boolean;
  emailError: string | null;
};

async function getFunctionError(error: unknown): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context && typeof (context as Response).clone === "function") {
    try {
      const body = await (context as Response).clone().json();
      if (body?.error || body?.message) return body.error || body.message;
    } catch {
      // Fall through to the SDK error message.
    }
  }
  return error instanceof Error ? error.message : "Could not send invitation email.";
}

const sendInvitationEmail = async (invitationId: string): Promise<{ sent: boolean; error: string | null }> => {
  // Prefer the Vercel serverless endpoint so invite emails work without Lovable credits.
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    try {
      const response = await fetch("/api/send-crm-invitation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          invitationId,
          appOrigin: window.location.origin,
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const payload = await response.json().catch(() => null);
        if (response.ok) return { sent: true, error: null };
        // Fall through to Edge Function only if the API route isn't deployed (404).
        if (response.status !== 404) {
          return {
            sent: false,
            error: payload?.error || payload?.message || "Could not send invitation email.",
          };
        }
      }
      // If response wasn't JSON (e.g. SPA fallback HTML on Lovable preview), fall through.
    } catch {
      // Network error reaching /api route — fall back to Supabase Edge Function.
    }
  }

  const { error } = await supabase.functions.invoke("send-crm-invitation", {
    body: {
      invitationId,
      appOrigin: window.location.origin,
    },
  });
  if (error) {
    return { sent: false, error: await getFunctionError(error) };
  }
  return { sent: true, error: null };
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  accepted: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  expired: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  revoked: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400",
};

export default function InviteUserPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("lead_manager");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [createdInvitation, setCreatedInvitation] = useState<CreatedInvitation | null>(null);

  const { data: invitations } = useQuery({
    queryKey: ["invitations"],
    queryFn: async () => {
      const { data } = await supabase.from("invitations").select("*").order("created_at", { ascending: false });
      return data || [];
    },
  });

  const createInvite = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("invitations").insert({
        email: email.trim().toLowerCase(),
        role: role as any,
        invited_by: user?.id,
      }).select("id, token, email, expires_at").single();
      if (error) throw error;
      const emailResult = await sendInvitationEmail(data.id);
      return {
        ...data,
        emailSent: emailResult.sent,
        emailError: emailResult.error,
      };
    },
    onSuccess: (invitation) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setCreatedInvitation(invitation);
      setEmail("");
      if (invitation.emailSent) {
        toast({
          title: "Invite email sent",
          description: `Invitation sent to ${invitation.email}. A backup link is also shown below.`,
        });
      } else {
        toast({
          title: "Invite link created, email not sent",
          description: invitation.emailError || "You can still copy and share the invite link manually below.",
          variant: "destructive",
        });
      }
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const resendInvite = useMutation({
    mutationFn: async (inv: { id: string; email: string }) => {
      setResendingId(inv.id);
      const result = await sendInvitationEmail(inv.id);
      if (!result.sent) {
        throw new Error(result.error || "Could not send invitation email.");
      }
      return inv;
    },
    onSuccess: (inv) => {
      setCreatedInvitation((current) =>
        current && current.id === inv.id
          ? { ...current, emailSent: true, emailError: null }
          : current
      );
      toast({
        title: "Invite email sent",
        description: `Invitation email sent to ${inv.email}.`,
      });
    },
    onError: (err: any, inv) => {
      const message = err?.message || "Could not send invitation email.";
      setCreatedInvitation((current) =>
        current && current.id === inv.id
          ? { ...current, emailSent: false, emailError: message }
          : current
      );
      toast({
        title: "Could not send invite email",
        description: message,
        variant: "destructive",
      });
    },
    onSettled: () => setResendingId(null),
  });

  const deleteInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invitations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast({ title: "Invitation deleted" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const copyInviteLink = async (token: string, id: string) => {
    const inviteUrl = new URL("/erp/accept-invite", window.location.origin);
    inviteUrl.searchParams.set("token", token);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl.toString());
      } else {
        throw new Error("Clipboard API unavailable");
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
      toast({ title: "Invite link copied", description: "Share this link with the invited teammate." });
    } catch {
      toast({ title: "Could not copy the invite link", description: "The full link is shown below; select and copy it manually.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Invite CRM Team Member</h1>
        <p className="text-sm text-muted-foreground">Send an email invitation with a secure link so your teammate can set a password and join the CRM.</p>
      </div>

      <Card className="p-6 border-0 shadow-sm">
        <form onSubmit={(e) => { e.preventDefault(); createInvite.mutate(); }} className="flex gap-3 items-end flex-wrap">
          <div className="space-y-1 flex-1 min-w-[200px]">
            <Label className="text-xs">Email Address</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="newmember@company.com" required />
          </div>
          <div className="space-y-1 w-40">
            <Label className="text-xs">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lead_manager">CRM Team Member</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="bg-accent hover:bg-accent/90 text-accent-foreground" disabled={createInvite.isPending}>
            {createInvite.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <UserPlus className="h-4 w-4 mr-1" />}
            {createInvite.isPending ? "Sending..." : "Send Invite"}
          </Button>
        </form>
      </Card>

      {createdInvitation && (
        <Card className={`space-y-4 p-6 ${createdInvitation.emailSent ? "border-primary/30 bg-primary/5" : "border-amber-500/40 bg-amber-500/5"}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold flex items-center gap-2">
                {createdInvitation.emailSent ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                )}
                {createdInvitation.emailSent ? "Invitation email sent" : "Email could not be sent — share link manually"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {createdInvitation.emailSent
                  ? `We emailed ${createdInvitation.email}. This link expires ${format(new Date(createdInvitation.expires_at), "MMM d, yyyy")}.`
                  : `${createdInvitation.emailError || "Email delivery failed."} The link for ${createdInvitation.email} is ready below and expires ${format(new Date(createdInvitation.expires_at), "MMM d, yyyy")}.`}
              </p>
            </div>
            {!createdInvitation.emailSent && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => resendInvite.mutate({ id: createdInvitation.id, email: createdInvitation.email })}
                disabled={resendingId === createdInvitation.id}
              >
                {resendingId === createdInvitation.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="mr-2 h-4 w-4" />
                )}
                Retry email
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="CRM invitation link"
              readOnly
              value={new URL(`/erp/accept-invite?token=${encodeURIComponent(createdInvitation.token)}`, window.location.origin).toString()}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1"
            />
            <Button type="button" onClick={() => copyInviteLink(createdInvitation.token, "latest-invite")}>
              {copiedId === "latest-invite" ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
              {copiedId === "latest-invite" ? "Copied" : "Copy invite link"}
            </Button>
          </div>
        </Card>
      )}

      <Card className="border-0 shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Invite Link</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invitations?.map((inv) => (
              <TableRow key={inv.id}>
                <TableCell className="font-medium">{inv.email}</TableCell>
                <TableCell><Badge variant="secondary">{inv.role}</Badge></TableCell>
                <TableCell>
                  <Badge variant="secondary" className={statusColors[inv.status] || ""}>
                    {inv.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => copyInviteLink(inv.token, inv.id)}
                    disabled={inv.status !== "pending" || new Date(inv.expires_at).getTime() <= Date.now()}
                  >
                    {copiedId === inv.id ? <Check className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                    {copiedId === inv.id ? "Copied" : "Copy Link"}
                  </Button>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{format(new Date(inv.expires_at), "MMM d")}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{format(new Date(inv.created_at), "MMM d")}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7"
                      title="Resend invite email"
                      aria-label={`Resend invite email to ${inv.email}`}
                      onClick={() => resendInvite.mutate({ id: inv.id, email: inv.email })}
                      disabled={
                        inv.status !== "pending" ||
                        new Date(inv.expires_at).getTime() <= Date.now() ||
                        resendingId === inv.id
                      }
                    >
                      {resendingId === inv.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive h-7">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete invitation?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete the invitation for {inv.email}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteInvite.mutate(inv.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
