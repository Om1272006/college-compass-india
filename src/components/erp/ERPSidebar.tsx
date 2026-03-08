import {
  LayoutDashboard, Database, Phone, Calendar, ClipboardList, User, X
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

const userMenu = [
  { title: "Dashboard", url: "/erp", icon: LayoutDashboard, end: true },
  { title: "My Leads", url: "/erp/leads", icon: ClipboardList },
  { title: "Call Logs", url: "/erp/calls", icon: Phone },
  { title: "Attendance", url: "/erp/attendance", icon: Calendar },
  { title: "Profile", url: "/erp/profile", icon: User },
];

interface ERPSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function ERPSidebar({ open, onClose }: ERPSidebarProps) {
  const renderLink = (item: typeof userMenu[0]) => (
    <NavLink
      key={item.url}
      to={item.url}
      end={item.end || false}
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
      <div className="px-4 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Logo" className="h-9 w-9 rounded-lg" />
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-sidebar-foreground truncate">Aarambhaveda</h1>
            <p className="text-[10px] text-sidebar-foreground/40 uppercase tracking-wider">ERP Portal</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            My Workspace
          </p>
          <div className="space-y-1">
            {userMenu.map((item) => renderLink(item))}
          </div>
        </div>
      </nav>

      <div className="px-4 py-3 border-t border-sidebar-border">
        <p className="text-[10px] text-sidebar-foreground/25">v2.0.0 • Aarambhaveda ERP</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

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
