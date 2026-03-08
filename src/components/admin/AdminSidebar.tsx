import {
  LayoutDashboard, GraduationCap, BookOpen, FileText, Users, MessageSquare,
  Image, Settings, BarChart3, ClipboardList, Shield, History, ImageIcon,
  Bell, Upload, CalendarDays, Phone, Clock, UserPlus, Target
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import logo from "@/assets/logo.png";

const salesItems = [
  { title: "Dashboard", url: "/secure-admin/dashboard", icon: LayoutDashboard },
  { title: "Today's Data", url: "/secure-admin/today-data", icon: Target },
  { title: "Leads", url: "/secure-admin/leads", icon: ClipboardList },
  { title: "Call Logs", url: "/secure-admin/call-logs", icon: Phone },
  { title: "Attendance", url: "/secure-admin/attendance", icon: Clock },
];

const contentItems = [
  { title: "Colleges", url: "/secure-admin/colleges", icon: GraduationCap },
  { title: "Courses", url: "/secure-admin/courses", icon: BookOpen },
  { title: "Exams", url: "/secure-admin/exams", icon: FileText },
  { title: "Blogs", url: "/secure-admin/blogs", icon: FileText },
  { title: "Testimonials", url: "/secure-admin/testimonials", icon: MessageSquare },
  { title: "Banners", url: "/secure-admin/banners", icon: Image },
  { title: "Media Library", url: "/secure-admin/media", icon: ImageIcon },
];

const adminItems = [
  { title: "Team", url: "/secure-admin/team", icon: Users },
  { title: "Invite User", url: "/secure-admin/invite-user", icon: UserPlus },
  { title: "Analytics", url: "/secure-admin/analytics", icon: BarChart3 },
  { title: "Audit Logs", url: "/secure-admin/audit-logs", icon: History },
  { title: "SEO Settings", url: "/secure-admin/seo", icon: Shield },
  { title: "Notifications", url: "/secure-admin/notifications", icon: Bell },
  { title: "Bulk Import", url: "/secure-admin/bulk-import", icon: Upload },
  { title: "Security", url: "/secure-admin/security", icon: Shield },
  { title: "System", url: "/secure-admin/system", icon: Settings },
];

export function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const renderItems = (items: typeof salesItems) =>
    items.map((item) => (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton asChild>
          <NavLink
            to={item.url}
            end={item.url === "/secure-admin/dashboard"}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sidebar-foreground/80 transition-all duration-200 hover:bg-[hsl(var(--sidebar-accent)/0.15)] hover:text-[hsl(var(--sidebar-primary))]"
            activeClassName="bg-[hsl(var(--sidebar-accent)/0.2)] text-[hsl(var(--sidebar-primary))] font-semibold shadow-sm"
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="text-sm">{item.title}</span>}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b border-sidebar-border">
        <img src={logo} alt="Logo" className="h-8 w-8 rounded-lg" />
        {!collapsed && (
          <div className="flex flex-col">
            <span className="font-bold text-sm text-sidebar-primary-foreground tracking-tight">Aarambh</span>
            <span className="text-[10px] text-sidebar-foreground/50 uppercase tracking-widest">CRM Dashboard</span>
          </div>
        )}
      </div>

      <SidebarContent className="px-2 py-3">
        {/* Sales & CRM */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.15em] text-sidebar-foreground/40 font-semibold mb-1 px-3">
            Sales & CRM
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">{renderItems(salesItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Content Management */}
        <SidebarGroup className="mt-4">
          <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.15em] text-sidebar-foreground/40 font-semibold mb-1 px-3">
            Content Management
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">{renderItems(contentItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Administration */}
        <SidebarGroup className="mt-4">
          <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.15em] text-sidebar-foreground/40 font-semibold mb-1 px-3">
            Administration
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">{renderItems(adminItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
