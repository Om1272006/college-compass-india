import {
  LayoutDashboard, Database, Phone, Calendar, ClipboardList,
  Users, UserPlus, BarChart3, History, Shield, Eye, X
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

const mainMenu = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, end: true },
  { title: "Today's Data", url: "/dashboard/todays-data", icon: Database },
  { title: "Leads", url: "/dashboard/leads", icon: Phone },
  { title: "Attendance", url: "/dashboard/attendance", icon: Calendar },
  { title: "Call Logs", url: "/dashboard/calls", icon: ClipboardList },
];

const adminMenu = [
  { title: "Team", url: "/dashboard/team", icon: Users },
  { title: "Invite User", url: "/dashboard/invite", icon: UserPlus },
  { title: "Analytics", url: "/dashboard/analytics", icon: BarChart3 },
  { title: "Audit Logs", url: "/dashboard/audit", icon: History },
  { title: "Security", url: "/dashboard/security", icon: Shield },
  { title: "Control Room", url: "/dashboard/control-room", icon: Eye },
];

interface ERPSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function ERPSidebar({ open, onClose }: ERPSidebarProps) {
  const { hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const renderLink = (item: typeof mainMenu[0], end?: boolean) => (
    <NavLink
      key={item.url}
      to={item.url}
      end={item.end || end}
      onClick={onClose}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
            : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-border"
        )
      }
    >
      <item.icon className="h-4 w-4 shrink-0" />
      <span>{item.title}</span>
    </NavLink>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-sidebar">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Logo" className="h-9 w-9 rounded-lg" />
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-sidebar-foreground truncate">Aarambhaveda</h1>
            <p className="text-[10px] text-sidebar-foreground/40 uppercase tracking-wider">Enterprise Portal</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            Main Menu
          </p>
          <div className="space-y-1">
            {mainMenu.map((item) => renderLink(item))}
          </div>
        </div>

        {isErpAdmin && (
          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
              Administration
            </p>
            <div className="space-y-1">
              {adminMenu.map((item) => renderLink(item))}
            </div>
          </div>
        )}
      </nav>

      {/* Version */}
      <div className="px-4 py-3 border-t border-sidebar-border">
        <p className="text-[10px] text-sidebar-foreground/25">v1.0.0 • Aarambhaveda ERP</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={onClose} />
          <aside className="relative w-64 h-full">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 text-sidebar-foreground/50 hover:text-sidebar-foreground"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
