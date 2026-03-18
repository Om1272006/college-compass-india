import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";
import { ERPLayout } from "./ERPLayout";

export function ProtectedERPRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, roles, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!user) return <Navigate to="/erp/login" replace />;

  // Only invited users (who have a role beyond 'user') can access ERP
  const hasInvitedRole = roles.some(r => r !== "user");
  if (!hasInvitedRole) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
          <p className="text-muted-foreground mb-4">
            Aapko ERP access ke liye admin dwara invite kiya jaana zaroori hai. Apne admin se sampark karein.
          </p>
          <a href="/" className="text-primary hover:underline text-sm">← Go to Homepage</a>
        </div>
      </div>
    );
  }

  // Only super_admin and admin go to admin panel, other roles use ERP
  const isFullAdmin = roles.includes("super_admin") || roles.includes("admin");
  if (isFullAdmin) return <Navigate to="/secure-admin/dashboard" replace />;

  return <ERPLayout>{children}</ERPLayout>;
}
