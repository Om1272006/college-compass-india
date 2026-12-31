import {
  LayoutDashboard, Phone, Calendar, ClipboardList, User, X,
  Bell, GraduationCap, BarChart3, PhoneCall, Settings, UserPlus,
  Target, List, PieChart, Users, GitBranch, TrendingUp, Gauge,
  FileText, MessageSquare, Image as ImageIcon, BookOpen, Building2, Megaphone, Search, Type
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import logo from "@/assets/logo.png";

const counselorMenu = [
  { title: "Dashboard", url: "/erp", icon: LayoutDashboard, end: true },
  { title: "Calling Dashboard", url: "/erp/calling", icon: PhoneCall },
  { title: "Follow-ups", url: "/erp/followups", icon: Bell },
  { title: "Call Logs", url: "/erp/calls", icon: Phone },
  { title: "Attendance", url: "/erp/attendance", icon: Calendar },
];

const admissionMenu = [
  { title: "Admission Tracking", url: "/erp/admissions", icon: GraduationCap },
  { title: "Admission Analytics", url: "/erp/admission-analytics", icon: TrendingUp },
];

const leadCaptureMenu = [
  { title: "Lead Dashboard", url: "/erp/lead-capture", icon: PieChart, end: true },
  { title: "All Leads", url: "/erp/lead-capture/list", icon: List },
  { title: "Add New Lead", url: "/erp/lead-capture/add", icon: UserPlus },
];

const assignmentMenu = [
  { title: "Assignment Dashboard", url: "/erp/assignments", icon: GitBranch, end: true },
  { title: "Assignment Rules", url: "/erp/settings", icon: Settings },
];

const managementMenu = [
  { title: "All ERP Leads", url: "/erp/leads", icon: ClipboardList },
  { title: "Performance", url: "/erp/performance", icon: BarChart3 },
  { title: "Daily KPI", url: "/erp/daily-kpi", icon: Gauge },
];

const personalMenu = [
  { title: "Profile", url: "/erp/profile", icon: User },
];

const websiteContentMenu = [
  { title: "Homepage Content", url: "/erp/site-content", icon: Type },
  { title: "Blogs", url: "/erp/blogs", icon: FileText },
  { title: "Testimonials", url: "/erp/testimonials", icon: MessageSquare },
  { title: "Banners", url: "/erp/banners", icon: Megaphone },
  { title: "Colleges", url: "/erp/colleges", icon: Building2 },
  { title: "Courses", url: "/erp/courses", icon: BookOpen },
  { title: "Exams", url: "/erp/exams", icon: GraduationCap },
  { title: "Media Library", url: "/erp/media", icon: ImageIcon },
  { title: "SEO Settings", url: "/erp/seo", icon: Search },
];

interface ERPSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function ERPSidebar({ open, onClose }: ERPSidebarProps) {
  const { hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const canManageContent =
    hasRole("super_admin") ||
    hasRole("super_admin") ||
    hasRole("content_manager") ||
    hasRole("editor") ||
    hasRole("seo_manager");

  const renderLink = (item: typeof counselorMenu[0]) => (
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
            <p className="text-[10px] text-sidebar-foreground/40 uppercase tracking-wider">Sales CRM</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            Counselor
          </p>
          <div className="space-y-1">
            {counselorMenu.map((item) => renderLink(item))}
          </div>
        </div>

        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            Admissions
          </p>
          <div className="space-y-1">
            {admissionMenu.map((item) => renderLink(item))}
          </div>
        </div>

        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            Lead Capture
          </p>
          <div className="space-y-1">
            {leadCaptureMenu.map((item) => renderLink(item))}
          </div>
        </div>

        {isErpAdmin && (
          <>
            <div>
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
                Lead Assignment
              </p>
              <div className="space-y-1">
                {assignmentMenu.map((item) => renderLink(item))}
              </div>
            </div>
            <div>
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
                Management
              </p>
              <div className="space-y-1">
                {managementMenu.map((item) => renderLink(item))}
              </div>
            </div>
          </>
        )}

        {canManageContent && (
          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
              Website Content
            </p>
            <div className="space-y-1">
              {websiteContentMenu.map((item) => renderLink(item))}
            </div>
          </div>
        )}

        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30">
            Account
          </p>
          <div className="space-y-1">
            {personalMenu.map((item) => renderLink(item))}
          </div>
        </div>
      </nav>

      <div className="px-4 py-3 border-t border-sidebar-border">
        <p className="text-[10px] text-sidebar-foreground/25">v3.0.0 • Aarambhaveda CRM</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:flex w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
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
