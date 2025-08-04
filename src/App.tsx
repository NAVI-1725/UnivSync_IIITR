import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { AuthGuard } from "@/components/auth/AuthGuard";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";
import NotificationCenterPage from "./pages/NotificationCenter";

// Admin pages
import UserManagement from "./pages/admin/UserManagement";
import CourseManagement from "./pages/admin/CourseManagement";
import CourseFloating from "./pages/admin/CourseFloating";
import RoleManagement from "./pages/admin/RoleManagement";
import SystemReports from "./pages/admin/SystemReports";
import LeaveManagement from "./pages/admin/LeaveManagement";
import GrievanceManagement from "./pages/admin/GrievanceManagement";
import AdminHostelManagement from "./pages/admin/HostelManagement";
import AdminFeeManagement from "./pages/admin/FeeManagement";
import RegistrationSessions from "./pages/admin/RegistrationSessions";
import SystemSettings from "./pages/admin/SystemSettings";
import TranscriptManagement from "./pages/admin/TranscriptManagement";
import GradeAnalytics from "./pages/admin/GradeAnalytics";
import ExamSessionManagement from "./pages/admin/ExamSessionManagement";
import ExamManagement from "./pages/admin/ExamManagement";
import ExamVenueManagement from "./pages/admin/ExamVenueManagement";

// Faculty pages
import FacultyCourses from "./pages/faculty/FacultyCourses";
import CourseApprovals from "./pages/faculty/CourseApprovals";
import CourseProposalReview from "./pages/faculty/CourseProposalReview";
import CreditLimits from "./pages/faculty/CreditLimits";
import AttendanceManagement from '@/pages/faculty/AttendanceManagement';
import GradeManagement from "./pages/faculty/GradeManagement";
import LeaveReview from "./pages/faculty/LeaveReview";
import FacultyLeave from "./pages/faculty/FacultyLeave";
import LeaveApproval from "./pages/faculty/LeaveApproval";
import WithdrawalApprovals from "./pages/faculty/WithdrawalApprovals";
import FacultyGrievances from "./pages/faculty/FacultyGrievances";

// Student pages
import StudentCourses from "./pages/student/StudentCourses";
import CourseRegistration from "./pages/student/CourseRegistration";
import FeeManagement from "./pages/student/FeeManagement";
import HostelManagement from "./pages/student/HostelManagement";
import MessManagement from "./pages/student/MessManagement";
import StudentGrievances from "./pages/student/StudentGrievances";
import StudentLeave from "./pages/student/StudentLeave";
import StudentHostelRequests from "./pages/student/HostelRequests";
import StudentGrades from "./pages/student/StudentGrades";
import StudentTranscript from "./pages/student/StudentTranscript";
import ExamRegistration from "./pages/student/ExamRegistration";
import HallTicketViewer from "./pages/student/HallTicketViewer";

// Warden pages
import WardenRoomManagement from "./pages/warden/RoomManagement";
import WardenMaintenanceIssues from "./pages/warden/MaintenanceIssues";
import WardenRoomRequests from "./pages/warden/RoomRequests";

// Attender pages
import AttenderMaintenanceIssues from "./pages/attender/MaintenanceIssues";

// HOD pages
import HodFaculty from "./pages/hod/HodFaculty";
import HodCourses from "./pages/hod/HodCourses";
import HodStudents from "./pages/hod/HodStudents";
import HodApprovals from "./pages/hod/HodApprovals";
import HodLeave from "./pages/hod/HodLeave";
import HodReports from "./pages/hod/HodReports";
import HodGrievances from "./pages/hod/HodGrievances";
import HodLeaveApproval from "./pages/hod/HodLeaveApproval";

// Dean pages
import DeanLeaveApproval from "./pages/dean/DeanLeaveApproval";
import DeanAnalytics from "./pages/dean/DeanAnalytics";

// Admin Leave Override
import AdminLeaveOverride from "./pages/admin/AdminLeaveOverride";

// New Modules
import PermissionMatrix from "./pages/admin/PermissionMatrix";
import GradeGenerator from "./pages/faculty/GradeGenerator";
import GradeCards from "./pages/admin/GradeCards";
import LeaveReports from "./pages/admin/LeaveReports";
import GradeReports from "./pages/admin/GradeReports";
import StudentLifecycleManagement from "./pages/admin/StudentLifecycleManagement";
import CourseRegistrationDashboard from "./pages/admin/CourseRegistrationDashboard";
import FacultyAdvisorDashboard from "./pages/faculty/FacultyAdvisorDashboard";
import RoleTestingDashboard from "./pages/admin/RoleTestingDashboard";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <div className="min-h-screen bg-background text-foreground antialiased">
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/dashboard" element={
                  <AuthGuard>
                    <Dashboard />
                  </AuthGuard>
                } />
                <Route path="/profile" element={
                  <AuthGuard>
                    <Profile />
                  </AuthGuard>
                } />
                <Route path="/notifications" element={
                  <AuthGuard>
                    <NotificationCenterPage />
                  </AuthGuard>
                } />
                
                {/* Admin Routes */}
                <Route path="/admin/users" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <UserManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/courses" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <CourseManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/course-floating" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <CourseFloating />
                  </AuthGuard>
                } />
                <Route path="/admin/course-status" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <CourseRegistrationDashboard />
                  </AuthGuard>
                } />
                <Route path="/faculty/advisor-dashboard" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <FacultyAdvisorDashboard />
                  </AuthGuard>
                } />
                <Route path="/admin/roles" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <RoleManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/reports" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <SystemReports />
                  </AuthGuard>
                } />
                <Route path="/admin/reports/leaves" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <LeaveReports />
                  </AuthGuard>
                } />
                <Route path="/admin/reports/grades" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <GradeReports />
                  </AuthGuard>
                } />
                <Route path="/admin/leave" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <LeaveManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/grievances" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <GrievanceManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/hostels" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <AdminHostelManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/fees" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <AdminFeeManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/registration-sessions" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <RegistrationSessions />
                  </AuthGuard>
                } />
                <Route path="/admin/settings" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <SystemSettings />
                  </AuthGuard>
                } />
                <Route path="/admin/transcripts" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <TranscriptManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/grade-analytics" element={
                  <AuthGuard requiredRole={["admin", "sub_admin", "hod", "dean"]}>
                    <GradeAnalytics />
                  </AuthGuard>
                } />
                <Route path="/admin/exam-sessions" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <ExamSessionManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/exams" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <ExamManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/exam-venues" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <ExamVenueManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/student-lifecycle" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <StudentLifecycleManagement />
                  </AuthGuard>
                } />
                <Route path="/admin/role-testing" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <RoleTestingDashboard />
                  </AuthGuard>
                } />
                
                {/* Faculty Routes */}
                <Route path="/faculty/courses" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <FacultyCourses />
                  </AuthGuard>
                } />
                <Route path="/faculty/approvals" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <CourseApprovals />
                  </AuthGuard>
                } />
                <Route path="/faculty/attendance" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <AttendanceManagement />
                  </AuthGuard>
                } />
                <Route path="/faculty/grades" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <GradeManagement />
                  </AuthGuard>
                } />
                <Route path="/faculty/leave-review" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <LeaveReview />
                  </AuthGuard>
                } />
                <Route path="/faculty/leave-approvals" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <LeaveApproval />
                  </AuthGuard>
                } />
                <Route path="/faculty/leave" element={
                  <AuthGuard requiredRole={["hod", "dean", "sub_admin"]}>
                    <LeaveApproval />
                  </AuthGuard>
                } />
                <Route path="/faculty/my-leave" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean", "staff"]}>
                    <FacultyLeave />
                  </AuthGuard>
                } />
                <Route path="/faculty/course-proposals" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <CourseProposalReview />
                  </AuthGuard>
                } />
                <Route path="/faculty/credit-limits" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <CreditLimits />
                  </AuthGuard>
                } />
                <Route path="/faculty/withdrawal-approvals" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <WithdrawalApprovals />
                  </AuthGuard>
                } />
                <Route path="/faculty/grievances" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean", "admin", "sub_admin"]}>
                    <FacultyGrievances />
                  </AuthGuard>
                } />
                
                {/* Student Routes */}
                <Route path="/student/courses" element={
                  <AuthGuard requiredRole="student">
                    <StudentCourses />
                  </AuthGuard>
                } />
                <Route path="/student/registration" element={
                  <AuthGuard requiredRole="student">
                    <CourseRegistration />
                  </AuthGuard>
                } />
                <Route path="/student/fees" element={
                  <AuthGuard requiredRole="student">
                    <FeeManagement />
                  </AuthGuard>
                } />
                <Route path="/student/hostel" element={
                  <AuthGuard requiredRole="student">
                    <HostelManagement />
                  </AuthGuard>
                } />
                <Route path="/student/mess" element={
                  <AuthGuard requiredRole="student">
                    <MessManagement />
                  </AuthGuard>
                } />
                <Route path="/student/grievances" element={
                  <AuthGuard requiredRole="student">
                    <StudentGrievances />
                  </AuthGuard>
                } />
                <Route path="/student/leave" element={
                  <AuthGuard requiredRole="student">
                    <StudentLeave />
                  </AuthGuard>
                } />
                <Route path="/student/hostel-requests" element={
                  <AuthGuard requiredRole="student">
                    <StudentHostelRequests />
                  </AuthGuard>
                } />
                <Route path="/student/grades" element={
                  <AuthGuard requiredRole="student">
                    <StudentGrades />
                  </AuthGuard>
                } />
                <Route path="/student/transcript" element={
                  <AuthGuard requiredRole="student">
                    <StudentTranscript />
                  </AuthGuard>
                } />
                <Route path="/student/exam-registration" element={
                  <AuthGuard requiredRole="student">
                    <ExamRegistration />
                  </AuthGuard>
                } />
                <Route path="/student/hall-ticket" element={
                  <AuthGuard requiredRole="student">
                    <HallTicketViewer />
                  </AuthGuard>
                } />
                
                {/* Warden Routes */}
                <Route path="/warden/rooms" element={
                  <AuthGuard requiredRole={["hostel_warden", "admin", "sub_admin"]}>
                    <WardenRoomManagement />
                  </AuthGuard>
                } />
                <Route path="/warden/requests" element={
                  <AuthGuard requiredRole={["hostel_warden", "admin", "sub_admin"]}>
                    <WardenRoomRequests />
                  </AuthGuard>
                } />
                <Route path="/warden/issues" element={
                  <AuthGuard requiredRole={["hostel_warden", "admin", "sub_admin"]}>
                    <WardenMaintenanceIssues />
                  </AuthGuard>
                } />
                
                {/* Attender Routes */}
                <Route path="/attender/issues" element={
                  <AuthGuard requiredRole={["attender", "admin", "sub_admin"]}>
                    <AttenderMaintenanceIssues />
                  </AuthGuard>
                } />
                
                {/* HOD Routes */}
                <Route path="/hod/faculty" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodFaculty />
                  </AuthGuard>
                } />
                <Route path="/hod/courses" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodCourses />
                  </AuthGuard>
                } />
                <Route path="/hod/students" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodStudents />
                  </AuthGuard>
                } />
                <Route path="/hod/approvals" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodApprovals />
                  </AuthGuard>
                } />
                <Route path="/hod/leave" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodLeave />
                  </AuthGuard>
                } />
                <Route path="/hod/reports" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodReports />
                  </AuthGuard>
                } />
                <Route path="/hod/leave-approvals" element={
                  <AuthGuard requiredRole={["hod", "admin", "sub_admin"]}>
                    <HodLeaveApproval />
                  </AuthGuard>
                } />
                <Route path="/hod/grievances" element={
                  <AuthGuard requiredRole={["hod", "dean", "admin", "sub_admin"]}>
                    <HodGrievances />
                  </AuthGuard>
                } />
                
                {/* Dean Routes */}
                <Route path="/dean/leave-approvals" element={
                  <AuthGuard requiredRole={["dean", "admin", "sub_admin"]}>
                    <DeanLeaveApproval />
                  </AuthGuard>
                } />
                <Route path="/dean/analytics" element={
                  <AuthGuard requiredRole={["dean", "admin", "sub_admin"]}>
                    <DeanAnalytics />
                  </AuthGuard>
                } />
                
                {/* Admin Leave Override */}
                <Route path="/admin/leave-override" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <AdminLeaveOverride />
                  </AuthGuard>
                } />
                
                {/* New Modules */}
                <Route path="/admin/permissions" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <PermissionMatrix />
                  </AuthGuard>
                } />
                <Route path="/admin/grade-cards" element={
                  <AuthGuard requiredRole={["admin", "sub_admin"]}>
                    <GradeCards />
                  </AuthGuard>
                } />
                <Route path="/faculty/grade-generator" element={
                  <AuthGuard requiredRole={["faculty", "hod", "dean"]}>
                    <GradeGenerator />
                  </AuthGuard>
                } />
                
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </div>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;