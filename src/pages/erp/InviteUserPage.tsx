import { useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  UserPlus,
  Mail,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Ban,
  RefreshCw,
  Clock,
  ShieldAlert,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

type InvitationRow = {
  id: string;
  email: string;
  role: string;
  status: string;
  effective_status: string;
  invited_by: string | null;
  invited_by_name?: string | null;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  email_delivery_status: "pending" | "sent" | "failed" | string;
  email_sent_at: string | null;
  email_error: string | null;
  created_at: string;
};

type RoleOption = {
  value: string;
  label: string;
};

const ALL_ROLE_OPTIONS: RoleOption[] = [
  { value: "lead_manager", label: "Employee (CRM Team Member)" },
  { value: "content_manager", label: "Content Manager" },
  { value: "seo_manager", label: "SEO Manager" },
  { value: "editor", label: "Editor" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Super Admin" },
];

const ROLE_LABELS: Record<string, string> = {
  lead_manager: "Employee",
  content_manager: "Content Manager",
  seo_manager: "SEO Manager",
  editor: "Editor",
  admin: "Admin",
  super_admin: "Super Admin",
};

const STATUS_BADGES: Record<string, string> = {
  pending:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  accepted:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  expired: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  revoked: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
};

const DELIVERY_BADGES: Record<string, string> = {
  sent: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  failed: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  pending:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
};

function getEffectiveStatus(inv: {
  status?: string;
  effective_status?: string;
  expires_at: string;
}): string {
  if (inv.effective_status) return inv.effective_status;
  if (
    inv.status === "pending" &&
    new Date(inv.expires_at).getTime() <= Date.now()
  ) {
    return "expired";
  }
  return inv.status || "pending";
}

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  return session.access_token;
}

export default function InviteUserPage() {
  const { isAdmin, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("lead_manager");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "accepted" | "expired" | "revoked"
  >("all");
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  // Only show roles the authenticated user is allowed to assign.
  // Backend & PostgreSQL RLS/RPCs independently enforce the exact same hierarchy.
  const assignableRoles = useMemo(
    () =>
      isSuperAdmin
        ? ALL_ROLE_OPTIONS
        : ALL_ROLE_OPTIONS.filter((opt) => opt.value !== "super_admin"),
    [isSuperAdmin],
  );

  const {
    data: invitations = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<InvitationRow[]>({
    queryKey: ["invitations"],
    enabled: isAdmin,
    queryFn: async () => {
      const token = await getAccessToken();
      const response = await fetch("/api/invitations", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error || "Could not load CRM invitations.",
        );
      }
      return (payload?.invitations || []) as InvitationRow[];
    },
  });

  const stats = useMemo(() => {
    const counts = {
      all: invitations.length,
      pending: 0,
      accepted: 0,
      expired: 0,
      revoked: 0,
    };
    for (const inv of invitations) {
      const st = getEffectiveStatus(inv);
      if (st === "pending") counts.pending++;
      else if (st === "accepted") counts.accepted++;
      else if (st === "expired") counts.expired++;
      else if (st === "revoked") counts.revoked++;
    }
    return counts;
  }, [invitations]);

  const filteredInvitations = useMemo(() => {
    if (statusFilter === "all") return invitations;
    return invitations.filter((inv) => getEffectiveStatus(inv) === statusFilter);
  }, [invitations, statusFilter]);

  const createInvite = useMutation({
    mutationFn: async () => {
      const trimmedEmail = email.trim().toLowerCase();
      const token = await getAccessToken();
      const response = await fetch("/api/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: trimmedEmail,
          role,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload?.error || "Could not create or send invitation.";
        const err = new Error(message) as Error & { created?: boolean };
        err.created = Boolean(payload?.created);
        throw err;
      }
      return payload as {
        created: boolean;
        sent: boolean;
        invitation: InvitationRow;
      };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setEmail("");
      const targetEmail = result.invitation.email;
      setLastFeedback({
        type: "success",
        title: "Invitation email sent",
        message: `A secure single-use invitation link was emailed to ${targetEmail} as ${ROLE_LABELS[result.invitation.role] || result.invitation.role}.`,
      });
      toast({
        title: "Invitation sent",
        description: `Email delivered to ${targetEmail}.`,
      });
    },
    onError: (err: Error & { created?: boolean }) => {
      if (err.created) {
        queryClient.invalidateQueries({ queryKey: ["invitations"] });
      }
      setLastFeedback({
        type: "error",
        title: err.created
          ? "Invitation created, but email failed to send"
          : "Could not send invitation",
        message: err.message,
      });
      toast({
        title: err.created ? "Email delivery failed" : "Invitation failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const resendInvite = useMutation({
    mutationFn: async (inv: InvitationRow) => {
      setResendingId(inv.id);
      const token = await getAccessToken();
      const response = await fetch("/api/send-crm-invitation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ invitationId: inv.id }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.sent) {
        throw new Error(
          payload?.error || "Could not resend invitation email.",
        );
      }
      return inv;
    },
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setLastFeedback({
        type: "success",
        title: "Invitation resent",
        message: `A fresh invitation link was emailed to ${inv.email}. Any previous link is now invalid.`,
      });
      toast({
        title: "Invitation resent",
        description: `Fresh invite email sent to ${inv.email}.`,
      });
    },
    onError: (err: Error) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setLastFeedback({
        type: "error",
        title: "Resend failed",
        message: err.message,
      });
      toast({
        title: "Resend failed",
        description: err.message,
        variant: "destructive",
      });
    },
    onSettled: () => setResendingId(null),
  });

  const revokeInvite = useMutation({
    mutationFn: async (inv: InvitationRow) => {
      setRevokingId(inv.id);
      const token = await getAccessToken();
      const response = await fetch("/api/invitations", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "revoke", invitationId: inv.id }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Could not revoke invitation.");
      }
      return inv;
    },
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setLastFeedback({
        type: "success",
        title: "Invitation revoked",
        message: `The invitation for ${inv.email} has been revoked and can no longer be used.`,
      });
      toast({
        title: "Invitation revoked",
        description: `Revoked invite for ${inv.email}.`,
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Could not revoke invitation",
        description: err.message,
        variant: "destructive",
      });
    },
    onSettled: () => setRevokingId(null),
  });

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center">
        <ShieldAlert className="h-8 w-8 mx-auto mb-3 text-destructive" />
        <h2 className="text-lg font-semibold">Access Restricted</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Only Admins and Super Admins can manage CRM invitations.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Invite CRM Team Member</h1>
          <p className="text-sm text-muted-foreground">
            Send a single-use, expiring email invitation. Links are generated securely from the trusted production domain and tokens are hashed in the database.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isRefetching}
        >
          <RefreshCw
            className={`h-4 w-4 mr-1.5 ${isRefetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Invite Form */}
      <Card className="p-6 border-0 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLastFeedback(null);
            createInvite.mutate();
          }}
          className="flex gap-3 items-end flex-wrap"
        >
          <div className="space-y-1 flex-1 min-w-[240px]">
            <Label htmlFor="invite-email" className="text-xs">
              Email Address
            </Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@aarambhveda.com"
              required
            />
          </div>
          <div className="space-y-1 w-60">
            <Label htmlFor="invite-role" className="text-xs">
              Authorized Role
            </Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="invite-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {assignableRoles.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="submit"
            className="bg-accent hover:bg-accent/90 text-accent-foreground"
            disabled={createInvite.isPending}
          >
            {createInvite.isPending ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4 mr-1.5" />
            )}
            {createInvite.isPending ? "Sending..." : "Send Invite"}
          </Button>
        </form>
        {!isSuperAdmin && (
          <p className="mt-3 text-xs text-muted-foreground">
            Note: Only Super Admins can invite another Super Admin account.
          </p>
        )}
      </Card>

      {/* Action feedback */}
      {lastFeedback && (
        <Card
          className={`p-4 flex items-start gap-3 ${
            lastFeedback.type === "success"
              ? "border-green-500/30 bg-green-500/5"
              : "border-destructive/40 bg-destructive/5"
          }`}
        >
          {lastFeedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          )}
          <div className="text-sm">
            <p className="font-semibold">{lastFeedback.title}</p>
            <p className="text-muted-foreground mt-0.5">
              {lastFeedback.message}
            </p>
          </div>
        </Card>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground">Pending</p>
          <p className="text-2xl font-bold mt-1">{stats.pending}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground">Accepted</p>
          <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">
            {stats.accepted}
          </p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground">Expired</p>
          <p className="text-2xl font-bold mt-1 text-red-600 dark:text-red-400">
            {stats.expired}
          </p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground">Revoked</p>
          <p className="text-2xl font-bold mt-1 text-muted-foreground">
            {stats.revoked}
          </p>
        </Card>
      </div>

      {/* Status filter tabs */}
      <Tabs
        value={statusFilter}
        onValueChange={(value) =>
          setStatusFilter(
            value as "all" | "pending" | "accepted" | "expired" | "revoked",
          )
        }
      >
        <TabsList>
          <TabsTrigger value="all">All ({stats.all})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
          <TabsTrigger value="accepted">
            Accepted ({stats.accepted})
          </TabsTrigger>
          <TabsTrigger value="expired">Expired ({stats.expired})</TabsTrigger>
          <TabsTrigger value="revoked">Revoked ({stats.revoked})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Invitations table */}
      <Card className="border-0 shadow-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Email Delivery</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-muted-foreground"
                >
                  <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                  Loading invitations...
                </TableCell>
              </TableRow>
            ) : filteredInvitations.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-muted-foreground"
                >
                  No invitations found for this filter.
                </TableCell>
              </TableRow>
            ) : (
              filteredInvitations.map((inv) => {
                const effStatus = getEffectiveStatus(inv);
                const canResend =
                  effStatus === "pending" || effStatus === "expired";
                const canRevoke =
                  effStatus === "pending" || effStatus === "expired";
                const delivery = inv.email_delivery_status || "pending";

                return (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.email}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {ROLE_LABELS[inv.role] || inv.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={STATUS_BADGES[effStatus] || ""}
                      >
                        {effStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge
                          variant="secondary"
                          className={DELIVERY_BADGES[delivery] || ""}
                        >
                          {delivery === "sent" && (
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                          )}
                          {delivery === "failed" && (
                            <AlertTriangle className="h-3 w-3 mr-1" />
                          )}
                          {delivery === "pending" && (
                            <Clock className="h-3 w-3 mr-1" />
                          )}
                          {delivery}
                        </Badge>
                        {delivery === "failed" && inv.email_error && (
                          <p
                            className="text-[11px] text-destructive max-w-[200px] truncate"
                            title={inv.email_error}
                          >
                            {inv.email_error}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {format(new Date(inv.expires_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {format(new Date(inv.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs h-8 px-2"
                          title="Resend invite email (rotates link)"
                          aria-label={`Resend invite email to ${inv.email}`}
                          onClick={() => resendInvite.mutate(inv)}
                          disabled={!canResend || resendingId === inv.id}
                        >
                          {resendingId === inv.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          ) : (
                            <Mail className="h-3.5 w-3.5 mr-1" />
                          )}
                          Resend
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive h-8 px-2 text-xs"
                              disabled={!canRevoke || revokingId === inv.id}
                            >
                              {revokingId === inv.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                              ) : (
                                <Ban className="h-3.5 w-3.5 mr-1" />
                              )}
                              Revoke
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Revoke invitation?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                This will immediately invalidate the invitation
                                link sent to <strong>{inv.email}</strong>. You
                                can create a new invitation later if needed.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => revokeInvite.mutate(inv)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Revoke Invitation
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
