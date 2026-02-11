import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AIAssistantButton } from "@/components/assistant/AIAssistantButton";
import { ProtectedAdminRoute } from "@/components/admin/ProtectedAdminRoute";
import { ProtectedERPRoute } from "@/components/erp/ProtectedERPRoute";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Colleges from "./pages/Colleges";
import CollegeDetail from "./pages/CollegeDetail";
import TopColleges from "./pages/TopColleges";
import Compare from "./pages/Compare";
import Courses from "./pages/Courses";
import About from "./pages/About";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ExamDetail from "./pages/ExamDetail";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminColleges from "./pages/admin/AdminColleges";
import AdminCollegeForm from "./pages/admin/AdminCollegeForm";
import AdminLeads from "./pages/admin/AdminLeads";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminAuditLogs from "./pages/admin/AdminAuditLogs";
import AdminMediaLibrary from "./pages/admin/AdminMediaLibrary";
import AdminNotifications from "./pages/admin/AdminNotifications";
import AdminBulkImport from "./pages/admin/AdminBulkImport";
import AdminPlaceholder from "./pages/admin/AdminPlaceholder";
import ERPLogin from "./pages/erp/ERPLogin";
import ERPDashboard from "./pages/erp/ERPDashboard";
import TodaysData from "./pages/erp/TodaysData";
import LeadsPage from "./pages/erp/LeadsPage";
import CallLogsPage from "./pages/erp/CallLogsPage";
import AttendancePage from "./pages/erp/AttendancePage";
import ProfilePage from "./pages/erp/ProfilePage";
import TeamPage from "./pages/erp/TeamPage";
import InviteUserPage from "./pages/erp/InviteUserPage";
import ERPPlaceholder from "./pages/erp/ERPPlaceholder";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Index />} />
            <Route path="/colleges" element={<Colleges />} />
            <Route path="/college/:id" element={<CollegeDetail />} />
            <Route path="/top-colleges" element={<TopColleges />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/about" element={<About />} />
            <Route path="/exams/:slug" element={<ExamDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* ERP Login */}
            <Route path="/erp/login" element={<ERPLogin />} />

            {/* ERP Dashboard Routes */}
            <Route path="/dashboard" element={<ProtectedERPRoute><ERPDashboard /></ProtectedERPRoute>} />
            <Route path="/dashboard/todays-data" element={<ProtectedERPRoute><TodaysData /></ProtectedERPRoute>} />
            <Route path="/dashboard/leads" element={<ProtectedERPRoute><LeadsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/calls" element={<ProtectedERPRoute><CallLogsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/attendance" element={<ProtectedERPRoute><AttendancePage /></ProtectedERPRoute>} />
            <Route path="/dashboard/profile" element={<ProtectedERPRoute><ProfilePage /></ProtectedERPRoute>} />

            {/* ERP Admin Routes */}
            <Route path="/dashboard/team" element={<ProtectedERPRoute adminOnly><TeamPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/team/:userId" element={<ProtectedERPRoute adminOnly><ERPPlaceholder title="Team Member Detail" /></ProtectedERPRoute>} />
            <Route path="/dashboard/invite" element={<ProtectedERPRoute adminOnly><InviteUserPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/analytics" element={<ProtectedERPRoute adminOnly><ERPPlaceholder title="Analytics" /></ProtectedERPRoute>} />
            <Route path="/dashboard/audit" element={<ProtectedERPRoute adminOnly><ERPPlaceholder title="Audit Logs" /></ProtectedERPRoute>} />
            <Route path="/dashboard/security" element={<ProtectedERPRoute adminOnly><ERPPlaceholder title="Security" /></ProtectedERPRoute>} />
            <Route path="/dashboard/control-room" element={<ProtectedERPRoute adminOnly><ERPPlaceholder title="Control Room" /></ProtectedERPRoute>} />

            {/* Legacy Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
            <Route path="/admin/colleges" element={<ProtectedAdminRoute><AdminColleges /></ProtectedAdminRoute>} />
            <Route path="/admin/colleges/:id" element={<ProtectedAdminRoute><AdminCollegeForm /></ProtectedAdminRoute>} />
            <Route path="/admin/leads" element={<ProtectedAdminRoute><AdminLeads /></ProtectedAdminRoute>} />
            <Route path="/admin/users" element={<ProtectedAdminRoute><AdminUsers /></ProtectedAdminRoute>} />
            <Route path="/admin/audit-logs" element={<ProtectedAdminRoute><AdminAuditLogs /></ProtectedAdminRoute>} />
            <Route path="/admin/media" element={<ProtectedAdminRoute><AdminMediaLibrary /></ProtectedAdminRoute>} />
            <Route path="/admin/notifications" element={<ProtectedAdminRoute><AdminNotifications /></ProtectedAdminRoute>} />
            <Route path="/admin/bulk-import" element={<ProtectedAdminRoute><AdminBulkImport /></ProtectedAdminRoute>} />
            <Route path="/admin/courses" element={<ProtectedAdminRoute><AdminPlaceholder title="Course Management" /></ProtectedAdminRoute>} />
            <Route path="/admin/exams" element={<ProtectedAdminRoute><AdminPlaceholder title="Exam Management" /></ProtectedAdminRoute>} />
            <Route path="/admin/blogs" element={<ProtectedAdminRoute><AdminPlaceholder title="Blog CMS" /></ProtectedAdminRoute>} />
            <Route path="/admin/testimonials" element={<ProtectedAdminRoute><AdminPlaceholder title="Testimonials" /></ProtectedAdminRoute>} />
            <Route path="/admin/banners" element={<ProtectedAdminRoute><AdminPlaceholder title="Banner Control" /></ProtectedAdminRoute>} />
            <Route path="/admin/seo" element={<ProtectedAdminRoute><AdminPlaceholder title="SEO Settings" /></ProtectedAdminRoute>} />
            <Route path="/admin/analytics" element={<ProtectedAdminRoute><AdminPlaceholder title="Analytics" /></ProtectedAdminRoute>} />
            <Route path="/admin/system" element={<ProtectedAdminRoute><AdminPlaceholder title="System Settings" /></ProtectedAdminRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          <AIAssistantButton />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
