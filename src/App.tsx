import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AIAssistantButton } from "@/components/assistant/AIAssistantButton";
import { ProtectedERPRoute } from "@/components/erp/ProtectedERPRoute";
import { AdminPageWrapper } from "@/components/admin/AdminPageWrapper";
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
import ExamDetail from "./pages/ExamDetail";
import Exams from "./pages/Exams";
import Profile from "./pages/Profile";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Contact from "./pages/Contact";
import ERPLogin from "./pages/erp/ERPLogin";
import ERPDashboard from "./pages/erp/ERPDashboard";
import TodaysData from "./pages/erp/TodaysData";
import LeadsPage from "./pages/erp/LeadsPage";
import CallLogsPage from "./pages/erp/CallLogsPage";
import AttendancePage from "./pages/erp/AttendancePage";
import ProfilePage from "./pages/erp/ProfilePage";
import TeamPage from "./pages/erp/TeamPage";
import InviteUserPage from "./pages/erp/InviteUserPage";
import { ProtectedAdminRoute } from "@/components/admin/ProtectedAdminRoute";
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
import AdminLogin from "./pages/admin/AdminLogin";
import CollegesManagement from "./pages/dashboard/CollegesManagement";
import BlogsPage from "./pages/dashboard/BlogsPage";
import TestimonialsPage from "./pages/dashboard/TestimonialsPage";
import BannersPage from "./pages/dashboard/BannersPage";
import CoursesPage from "./pages/dashboard/CoursesPage";
import ExamsPage from "./pages/dashboard/ExamsPage";
import SEOPage from "./pages/dashboard/SEOPage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import AuditLogsPage from "./pages/dashboard/AuditLogsPage";
import SecurityPage from "./pages/dashboard/SecurityPage";
import SystemPage from "./pages/dashboard/SystemPage";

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
            <Route path="/exams" element={<Exams />} />
            <Route path="/exams/:slug" element={<ExamDetail />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/profile" element={<Profile />} />

            {/* Legacy login routes redirect to unified login */}
            <Route path="/erp/login" element={<Navigate to="/login" replace />} />
            <Route path="/admin/login" element={<Navigate to="/secure-admin" replace />} />
            <Route path="/admin/*" element={<Navigate to="/secure-admin" replace />} />

            {/* Secure Admin Panel */}
            <Route path="/secure-admin" element={<AdminLogin />} />
            {/* Sales & CRM */}
            <Route path="/secure-admin/dashboard" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
            <Route path="/secure-admin/today-data" element={<ProtectedAdminRoute><AdminPageWrapper><TodaysData /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/leads" element={<ProtectedAdminRoute><AdminLeads /></ProtectedAdminRoute>} />
            <Route path="/secure-admin/call-logs" element={<ProtectedAdminRoute><AdminPageWrapper><CallLogsPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/attendance" element={<ProtectedAdminRoute><AdminPageWrapper><AttendancePage /></AdminPageWrapper></ProtectedAdminRoute>} />
            {/* Content Management */}
            <Route path="/secure-admin/colleges" element={<ProtectedAdminRoute><AdminColleges /></ProtectedAdminRoute>} />
            <Route path="/secure-admin/colleges/:id" element={<ProtectedAdminRoute><AdminPageWrapper><AdminCollegeForm /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/courses" element={<ProtectedAdminRoute><AdminPageWrapper><CoursesPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/exams" element={<ProtectedAdminRoute><AdminPageWrapper><ExamsPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/blogs" element={<ProtectedAdminRoute><AdminPageWrapper><BlogsPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/testimonials" element={<ProtectedAdminRoute><AdminPageWrapper><TestimonialsPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/banners" element={<ProtectedAdminRoute><AdminPageWrapper><BannersPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/media" element={<ProtectedAdminRoute><AdminPageWrapper><AdminMediaLibrary /></AdminPageWrapper></ProtectedAdminRoute>} />
            {/* Administration */}
            <Route path="/secure-admin/team" element={<ProtectedAdminRoute><AdminPageWrapper><TeamPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/invite-user" element={<ProtectedAdminRoute><AdminPageWrapper><InviteUserPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/analytics" element={<ProtectedAdminRoute><AdminPageWrapper><AnalyticsPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/audit-logs" element={<ProtectedAdminRoute><AdminAuditLogs /></ProtectedAdminRoute>} />
            <Route path="/secure-admin/seo" element={<ProtectedAdminRoute><AdminPageWrapper><SEOPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/notifications" element={<ProtectedAdminRoute><AdminPageWrapper><AdminNotifications /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/bulk-import" element={<ProtectedAdminRoute><AdminPageWrapper><AdminBulkImport /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/security" element={<ProtectedAdminRoute><AdminPageWrapper><SecurityPage /></AdminPageWrapper></ProtectedAdminRoute>} />
            <Route path="/secure-admin/system" element={<ProtectedAdminRoute><AdminPageWrapper><SystemPage /></AdminPageWrapper></ProtectedAdminRoute>} />

            {/* Unified Dashboard - Sales & CRM */}
            <Route path="/dashboard" element={<ProtectedERPRoute><ERPDashboard /></ProtectedERPRoute>} />
            <Route path="/dashboard/todays-data" element={<ProtectedERPRoute><TodaysData /></ProtectedERPRoute>} />
            <Route path="/dashboard/leads" element={<ProtectedERPRoute><LeadsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/calls" element={<ProtectedERPRoute><CallLogsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/attendance" element={<ProtectedERPRoute><AttendancePage /></ProtectedERPRoute>} />
            <Route path="/dashboard/profile" element={<ProtectedERPRoute><ProfilePage /></ProtectedERPRoute>} />

            {/* Unified Dashboard - Content Management (Admin) */}
            <Route path="/dashboard/colleges" element={<ProtectedERPRoute adminOnly><CollegesManagement /></ProtectedERPRoute>} />
            <Route path="/dashboard/courses" element={<ProtectedERPRoute adminOnly><CoursesPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/exams" element={<ProtectedERPRoute adminOnly><ExamsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/blogs" element={<ProtectedERPRoute adminOnly><BlogsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/testimonials" element={<ProtectedERPRoute adminOnly><TestimonialsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/banners" element={<ProtectedERPRoute adminOnly><BannersPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/media" element={<ProtectedERPRoute adminOnly><AdminMediaLibrary /></ProtectedERPRoute>} />

            {/* Unified Dashboard - Administration (Admin) */}
            <Route path="/dashboard/team" element={<ProtectedERPRoute adminOnly><TeamPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/invite" element={<ProtectedERPRoute adminOnly><InviteUserPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/analytics" element={<ProtectedERPRoute adminOnly><AnalyticsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/audit" element={<ProtectedERPRoute adminOnly><AuditLogsPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/seo" element={<ProtectedERPRoute adminOnly><SEOPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/notifications" element={<ProtectedERPRoute adminOnly><AdminNotifications /></ProtectedERPRoute>} />
            <Route path="/dashboard/bulk-import" element={<ProtectedERPRoute adminOnly><AdminBulkImport /></ProtectedERPRoute>} />
            <Route path="/dashboard/security" element={<ProtectedERPRoute adminOnly><SecurityPage /></ProtectedERPRoute>} />
            <Route path="/dashboard/system" element={<ProtectedERPRoute adminOnly><SystemPage /></ProtectedERPRoute>} />


            <Route path="*" element={<NotFound />} />
          </Routes>
          <AIAssistantButton />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
