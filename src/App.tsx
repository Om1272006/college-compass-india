import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AIAssistantProvider } from "@/contexts/AIAssistantContext";
import { AIAssistantButton } from "@/components/assistant/AIAssistantButton";
import { ProtectedERPRoute } from "@/components/erp/ProtectedERPRoute";
import { ProtectedCMSRoute } from "@/components/erp/ProtectedCMSRoute";
import { AdminLayout } from "@/components/admin/AdminLayout";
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
import Blogs from "./pages/Blogs";
import BlogDetail from "./pages/BlogDetail";
import EditorialPolicy from "./pages/EditorialPolicy";
import FactCheckingPolicy from "./pages/FactCheckingPolicy";
import ContentUpdatePolicy from "./pages/ContentUpdatePolicy";
import ERPLogin from "./pages/erp/ERPLogin";
import ERPDashboard from "./pages/erp/ERPDashboard";
import TodaysData from "./pages/erp/TodaysData";
import LeadsPage from "./pages/erp/LeadsPage";
import CallLogsPage from "./pages/erp/CallLogsPage";
import AttendancePage from "./pages/erp/AttendancePage";
import ProfilePage from "./pages/erp/ProfilePage";
import TeamPage from "./pages/erp/TeamPage";
import CallingDashboard from "./pages/erp/CallingDashboard";
import FollowUpsPage from "./pages/erp/FollowUpsPage";
import AdmissionsPage from "./pages/erp/AdmissionsPage";
import AdmissionAnalyticsPage from "./pages/erp/AdmissionAnalyticsPage";
import PerformancePage from "./pages/erp/PerformancePage";
import DailyKPIPage from "./pages/erp/DailyKPIPage";
import AssignmentSettingsPage from "./pages/erp/AssignmentSettingsPage";
import LeadAssignmentDashboard from "./pages/erp/LeadAssignmentDashboard";
import LeadTransferPage from "./pages/erp/LeadTransferPage";
import InviteUserPage from "./pages/erp/InviteUserPage";
import AcceptInvitePage from "./pages/erp/AcceptInvitePage";
import UserDetailPage from "./pages/erp/UserDetailPage";
import LeadCaptureDashboard from "./pages/erp/LeadCaptureDashboard";
import LeadCaptureList from "./pages/erp/LeadCaptureList";
import LeadCaptureDetail from "./pages/erp/LeadCaptureDetail";
import AddLeadPage from "./pages/erp/AddLeadPage";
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
import SiteContentPage from "./pages/erp/SiteContentPage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import AuditLogsPage from "./pages/dashboard/AuditLogsPage";
import SecurityPage from "./pages/dashboard/SecurityPage";
import SystemPage from "./pages/dashboard/SystemPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <AIAssistantProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Index />} />
            <Route path="/colleges" element={<Colleges />} />
            <Route path="/colleges/:category" element={<Colleges />} />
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
            <Route path="/blog" element={<Blogs />} />
            <Route path="/blog/:slug" element={<BlogDetail />} />
            <Route path="/editorial-policy" element={<EditorialPolicy />} />
            <Route path="/fact-checking-policy" element={<FactCheckingPolicy />} />
            <Route path="/content-update-policy" element={<ContentUpdatePolicy />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/profile" element={<Profile />} />

            {/* ERP dedicated login */}
            <Route path="/erp/login" element={<ERPLogin />} />
            <Route path="/erp/accept-invite" element={<AcceptInvitePage />} />
            <Route path="/admin/login" element={<Navigate to="/secure-admin" replace />} />
            <Route path="/admin/*" element={<Navigate to="/secure-admin" replace />} />

            {/* User ERP Portal */}
            <Route path="/erp" element={<ProtectedERPRoute><ERPDashboard /></ProtectedERPRoute>} />
            <Route path="/erp/calling" element={<ProtectedERPRoute><CallingDashboard /></ProtectedERPRoute>} />
            <Route path="/erp/followups" element={<ProtectedERPRoute><FollowUpsPage /></ProtectedERPRoute>} />
            <Route path="/erp/leads" element={<ProtectedERPRoute><LeadsPage /></ProtectedERPRoute>} />
            <Route path="/erp/calls" element={<ProtectedERPRoute><CallLogsPage /></ProtectedERPRoute>} />
            <Route path="/erp/admissions" element={<ProtectedERPRoute><AdmissionsPage /></ProtectedERPRoute>} />
            <Route path="/erp/admission-analytics" element={<ProtectedERPRoute><AdmissionAnalyticsPage /></ProtectedERPRoute>} />
            <Route path="/erp/attendance" element={<ProtectedERPRoute><AttendancePage /></ProtectedERPRoute>} />
            <Route path="/erp/performance" element={<ProtectedERPRoute><PerformancePage /></ProtectedERPRoute>} />
            <Route path="/erp/daily-kpi" element={<ProtectedERPRoute><DailyKPIPage /></ProtectedERPRoute>} />
            <Route path="/erp/settings" element={<ProtectedERPRoute><AssignmentSettingsPage /></ProtectedERPRoute>} />
            <Route path="/erp/assignments" element={<ProtectedERPRoute><LeadAssignmentDashboard /></ProtectedERPRoute>} />
            <Route path="/erp/profile" element={<ProtectedERPRoute><ProfilePage /></ProtectedERPRoute>} />
            <Route path="/erp/lead-capture" element={<ProtectedERPRoute><LeadCaptureDashboard /></ProtectedERPRoute>} />
            <Route path="/erp/lead-capture/list" element={<ProtectedERPRoute><LeadCaptureList /></ProtectedERPRoute>} />
            <Route path="/erp/lead-capture/add" element={<ProtectedERPRoute><AddLeadPage /></ProtectedERPRoute>} />
            <Route path="/erp/lead-capture/:id" element={<ProtectedERPRoute><LeadCaptureDetail /></ProtectedERPRoute>} />

            {/* Website Content Management - Super Admin only */}
            <Route path="/erp/blogs" element={<ProtectedCMSRoute><BlogsPage /></ProtectedCMSRoute>} />
            <Route path="/erp/testimonials" element={<ProtectedCMSRoute><TestimonialsPage /></ProtectedCMSRoute>} />
            <Route path="/erp/banners" element={<ProtectedCMSRoute><BannersPage /></ProtectedCMSRoute>} />
            <Route path="/erp/colleges" element={<ProtectedCMSRoute><AdminColleges /></ProtectedCMSRoute>} />
            <Route path="/erp/colleges/:id" element={<ProtectedCMSRoute><AdminCollegeForm /></ProtectedCMSRoute>} />
            <Route path="/erp/courses" element={<ProtectedCMSRoute><CoursesPage /></ProtectedCMSRoute>} />
            <Route path="/erp/exams" element={<ProtectedCMSRoute><ExamsPage /></ProtectedCMSRoute>} />
            <Route path="/erp/media" element={<ProtectedCMSRoute><AdminMediaLibrary /></ProtectedCMSRoute>} />
            <Route path="/erp/seo" element={<ProtectedCMSRoute><SEOPage /></ProtectedCMSRoute>} />
            <Route path="/erp/site-content" element={<ProtectedCMSRoute><SiteContentPage /></ProtectedCMSRoute>} />

            {/* Secure Admin Panel */}
            <Route path="/secure-admin" element={<AdminLogin />} />
            
            {/* Sales & CRM */}
            <Route path="/secure-admin/dashboard" element={<ProtectedAdminRoute><AdminLayout><AdminDashboard /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/today-data" element={<ProtectedAdminRoute><AdminLayout><TodaysData /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/leads" element={<ProtectedAdminRoute><AdminLayout><AdminLeads /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/call-logs" element={<ProtectedAdminRoute><AdminLayout><CallLogsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/attendance" element={<ProtectedAdminRoute><AdminLayout><AttendancePage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/lead-capture" element={<ProtectedAdminRoute><AdminLayout><LeadCaptureDashboard /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/admissions" element={<ProtectedAdminRoute><AdminLayout><AdmissionsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/admission-analytics" element={<ProtectedAdminRoute><AdminLayout><AdmissionAnalyticsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/daily-kpi" element={<ProtectedAdminRoute><AdminLayout><DailyKPIPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/lead-capture/list" element={<ProtectedAdminRoute><AdminLayout><LeadCaptureList /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/lead-capture/add" element={<ProtectedAdminRoute><AdminLayout><AddLeadPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/lead-capture/:id" element={<ProtectedAdminRoute><AdminLayout><LeadCaptureDetail /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/assignments" element={<ProtectedAdminRoute><AdminLayout><LeadAssignmentDashboard /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/assignment-rules" element={<ProtectedAdminRoute><AdminLayout><AssignmentSettingsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/lead-transfer" element={<ProtectedAdminRoute><AdminLayout><LeadTransferPage /></AdminLayout></ProtectedAdminRoute>} />
            
            {/* Content Management */}
            <Route path="/secure-admin/site-content" element={<ProtectedAdminRoute><AdminLayout><SiteContentPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/colleges" element={<ProtectedAdminRoute><AdminLayout><AdminColleges /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/colleges/:id" element={<ProtectedAdminRoute><AdminLayout><AdminCollegeForm /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/courses" element={<ProtectedAdminRoute><AdminLayout><CoursesPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/exams" element={<ProtectedAdminRoute><AdminLayout><ExamsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/blogs" element={<ProtectedAdminRoute><AdminLayout><BlogsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/testimonials" element={<ProtectedAdminRoute><AdminLayout><TestimonialsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/banners" element={<ProtectedAdminRoute><AdminLayout><BannersPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/media" element={<ProtectedAdminRoute><AdminLayout><AdminMediaLibrary /></AdminLayout></ProtectedAdminRoute>} />
            
            {/* Administration */}
            <Route path="/secure-admin/team" element={<ProtectedAdminRoute><AdminLayout><TeamPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/invite-user" element={<ProtectedAdminRoute><AdminLayout><InviteUserPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/team/:userId" element={<ProtectedAdminRoute><AdminLayout><UserDetailPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/analytics" element={<ProtectedAdminRoute><AdminLayout><AnalyticsPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/audit-logs" element={<ProtectedAdminRoute><AdminLayout><AdminAuditLogs /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/seo" element={<ProtectedAdminRoute><AdminLayout><SEOPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/notifications" element={<ProtectedAdminRoute><AdminLayout><AdminNotifications /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/bulk-import" element={<ProtectedAdminRoute><AdminLayout><AdminBulkImport /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/security" element={<ProtectedAdminRoute><AdminLayout><SecurityPage /></AdminLayout></ProtectedAdminRoute>} />
            <Route path="/secure-admin/system" element={<ProtectedAdminRoute><AdminLayout><SystemPage /></AdminLayout></ProtectedAdminRoute>} />

            {/* Redirect /dashboard to /secure-admin/dashboard */}
            <Route path="/dashboard" element={<Navigate to="/secure-admin/dashboard" replace />} />
            <Route path="/dashboard/*" element={<Navigate to="/secure-admin/dashboard" replace />} />


            <Route path="*" element={<NotFound />} />
          </Routes>
          <AIAssistantButton />
        </BrowserRouter>
      </TooltipProvider>
    </AIAssistantProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
