import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "./AdminSidebar";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { LogOut, Bell } from "lucide-react";

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-[hsl(var(--admin-bg))]">
        <AdminSidebar />
        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center justify-between border-b border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-card))] px-5 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="text-[hsl(var(--admin-text-muted))] hover:text-[hsl(var(--admin-text))]" />
              <div className="h-5 w-px bg-[hsl(var(--admin-border))]" />
              <span className="text-sm font-medium text-[hsl(var(--admin-text-muted))]">CRM Dashboard</span>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="text-[hsl(var(--admin-text-muted))] hover:text-[hsl(var(--admin-accent))]">
                <Bell className="h-4 w-4" />
              </Button>
              <div className="h-5 w-px bg-[hsl(var(--admin-border))]" />
              <span className="text-xs text-[hsl(var(--admin-text-muted))]">{user?.email}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-[hsl(var(--admin-text-muted))] hover:text-destructive text-xs"
              >
                <LogOut className="h-3.5 w-3.5 mr-1" /> Logout
              </Button>
            </div>
          </header>
          <main className="flex-1 p-6 overflow-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
