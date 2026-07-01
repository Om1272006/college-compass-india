import {
  LayoutDashboard, GraduationCap, BookOpen, FileText, Users, MessageSquare,
  Image, Settings, BarChart3, ClipboardList, Shield, History, ImageIcon,
  Bell, Upload, CalendarCheck, Phone, UserPlus, UsersRound, TrendingUp,
  Target, List, PieChart, GitBranch, Gauge, ArrowLeftRight, Type
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import logo from "@/assets/logo.png";

const salesItems = [
  { title: "Dashboard", url: "/secure-admin/dashboard", icon: LayoutDashboard },
  { title: "Today's Data", url: "/secure-admin/today-data", icon: TrendingUp },
  { title: "Leads", url: "/secure-admin/leads", icon: ClipboardList },
  { title: "Call Logs", url: "/secure-admin/call-logs", icon: Phone },
  { title: "Attendance", url: "/secure-admin/attendance", icon: CalendarCheck },
  { title: "Admission Tracking", url: "/secure-admin/admissions", icon: GraduationCap },
  { title: "Admission Analytics", url: "/secure-admin/admission-analytics", icon: BarChart3 },
  { title: "Daily KPI Tracker", url: "/secure-admin/daily-kpi", icon: Gauge },
];

const leadCaptureItems = [
  { title: "Lead Dashboard", url: "/secure-admin/lead-capture", icon: PieChart },
  { title: "All Captured Leads", url: "/secure-admin/lead-capture/list", icon: List },
  { title: "Add New Lead", url: "/secure-admin/lead-capture/add", icon: UserPlus },
];

const leadAssignmentItems = [
  { title: "Assignment Dashboard", url: "/secure-admin/assignments", icon: GitBranch },
  { title: "Lead Transfer", url: "/secure-admin/lead-transfer", icon: ArrowLeftRight },
  { title: "Assignment Rules", url: "/secure-admin/assignment-rules", icon: Settings },
];

const contentItems = [
  { title: "Homepage Content", url: "/secure-admin/site-content", icon: Type },
  { title: "Colleges", url: "/secure-admin/colleges", icon: GraduationCap },
  { title: "Courses", url: "/secure-admin/courses", icon: BookOpen },
  { title: "Exams", url: "/secure-admin/exams", icon: FileText },
  { title: "Blogs", url: "/secure-admin/blogs", icon: FileText },
  { title: "Testimonials", url: "/secure-admin/testimonials", icon: MessageSquare },
  { title: "Banners", url: "/secure-admin/banners", icon: Image },
  { title: "Media Library", url: "/secure-admin/media", icon: ImageIcon },
];

const adminItems = [
  { title: "Team", url: "/secure-admin/team", icon: UsersRound },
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
            className="hover:bg-sidebar-accent"
            activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
          >
            <item.icon className="mr-2 h-4 w-4 shrink-0" />
            {!collapsed && <span>{item.title}</span>}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-sidebar-border">
        <img src={logo} alt="Logo" className="h-8" />
        {!collapsed && <span className="font-semibold text-sm">Aarambh Admin</span>}
      </div>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Sales & CRM</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(salesItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Lead Capture</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(leadCaptureItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Lead Assignment</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(leadAssignmentItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Content Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(contentItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Administration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(adminItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
