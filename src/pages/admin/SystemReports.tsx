import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart3, 
  Users, 
  BookOpen, 
  FileText, 
  Calendar, 
  TrendingUp, 
  Download,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  ExternalLink
} from 'lucide-react';


interface SystemStats {
  totalUsers: number;
  totalStudents: number;
  totalFaculty: number;
  totalCourses: number;
  activeCourses: number;
  pendingRegistrations: number;
  pendingLeaves: number;
  openGrievances: number;
}

const SystemReports = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<SystemStats>({
    totalUsers: 0,
    totalStudents: 0,
    totalFaculty: 0,
    totalCourses: 0,
    activeCourses: 0,
    pendingRegistrations: 0,
    pendingLeaves: 0,
    openGrievances: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  useEffect(() => {
    fetchSystemStats();
    fetchRecentActivities();
  }, []);

  const fetchSystemStats = async () => {
    try {
      // Fetch user statistics
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('role')
        .eq('is_active', true);

      if (profilesError) throw profilesError;

      const totalUsers = profiles?.length || 0;
      const totalStudents = profiles?.filter(p => p.role === 'student').length || 0;
      const totalFaculty = profiles?.filter(p => p.role === 'faculty').length || 0;

      // Fetch course statistics
      const { data: courses, error: coursesError } = await supabase
        .from('courses')
        .select('is_active');

      if (coursesError) throw coursesError;

      const totalCourses = courses?.length || 0;
      const activeCourses = courses?.filter(c => c.is_active).length || 0;

      // Fetch registration statistics
      const { data: registrations, error: registrationsError } = await supabase
        .from('course_registrations')
        .select('status')
        .eq('status', 'pending');

      if (registrationsError) throw registrationsError;

      const pendingRegistrations = registrations?.length || 0;

      // Fetch leave statistics
      const { data: leaves, error: leavesError } = await supabase
        .from('leave_requests')
        .select('status')
        .eq('status', 'pending');

      if (leavesError) throw leavesError;

      const pendingLeaves = leaves?.length || 0;

      // Fetch grievance statistics
      const { data: grievances, error: grievancesError } = await supabase
        .from('grievances')
        .select('status')
        .in('status', ['submitted', 'under_review']);

      if (grievancesError) throw grievancesError;

      const openGrievances = grievances?.length || 0;

      setStats({
        totalUsers,
        totalStudents,
        totalFaculty,
        totalCourses,
        activeCourses,
        pendingRegistrations,
        pendingLeaves,
        openGrievances
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch system statistics',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentActivities = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select(`
          *,
          profiles (full_name, user_id_custom)
        `)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setRecentActivities(data || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    }
  };

  const generateReport = async (reportType: string) => {
    toast({
      title: 'Generating Report',
      description: `${reportType} report is being generated...`,
    });

    try {
      let reportData: any[] = [];
      let headers: string[] = [];
      let fileName = '';

      switch (reportType) {
        case 'Student Enrollment':
          const { data: students } = await supabase
            .from('profiles')
            .select('user_id_custom, full_name, email, branch, year, role')
            .eq('role', 'student')
            .eq('is_active', true);
          
          reportData = students || [];
          headers = ['Student ID', 'Full Name', 'Email', 'Branch', 'Year', 'Role'];
          fileName = 'student_enrollment_report';
          break;

        case 'Leave Summary':
          const { data: leaves } = await supabase
            .from('leave_requests')
            .select(`
              id,
              user_id,
              leave_type,
              start_date,
              end_date,
              status,
              reason
            `)
            .order('created_at', { ascending: false });

          // Get profiles separately
          const userIds = leaves?.map(l => l.user_id).filter(Boolean) || [];
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .in('id', userIds);
          
          reportData = leaves?.map(leave => {
            const profile = profiles?.find(p => p.id === leave.user_id);
            return {
              'Request ID': leave.id,
              'Student ID': profile?.user_id_custom || 'N/A',
              'Student Name': profile?.full_name || 'N/A',
              'Branch': profile?.branch || 'N/A',
              'Leave Type': leave.leave_type,
              'Start Date': leave.start_date,
              'End Date': leave.end_date,
              'Status': leave.status,
              'Reason': leave.reason
            };
          }) || [];
          headers = ['Request ID', 'Student ID', 'Student Name', 'Branch', 'Leave Type', 'Start Date', 'End Date', 'Status', 'Reason'];
          fileName = 'leave_summary_report';
          break;

        case 'Course Performance':
          const { data: courses } = await supabase
            .from('courses')
            .select(`
              course_code,
              course_name,
              credits,
              branch,
              is_active,
              course_registrations (count)
            `);
          
          reportData = courses?.map(course => ({
            'Course Code': course.course_code,
            'Course Name': course.course_name,
            'Credits': course.credits,
            'Branch': course.branch,
            'Status': course.is_active ? 'Active' : 'Inactive',
            'Enrollments': course.course_registrations?.length || 0
          })) || [];
          headers = ['Course Code', 'Course Name', 'Credits', 'Branch', 'Status', 'Enrollments'];
          fileName = 'course_performance_report';
          break;

        case 'Grievance Analysis':
          const { data: grievances } = await supabase
            .from('grievances')
            .select(`
              id,
              user_id,
              title,
              category,
              priority,
              status,
              created_at,
              resolved_at
            `)
            .order('created_at', { ascending: false });

          // Get profiles for grievances
          const grievanceUserIds = grievances?.map(g => g.user_id).filter(Boolean) || [];
          const { data: grievanceProfiles } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .in('id', grievanceUserIds);
          
          reportData = grievances?.map(grievance => {
            const profile = grievanceProfiles?.find(p => p.id === grievance.user_id);
            return {
              'Grievance ID': grievance.id,
              'Student ID': profile?.user_id_custom || 'N/A',
              'Student Name': profile?.full_name || 'N/A',
              'Branch': profile?.branch || 'N/A',
              'Title': grievance.title,
              'Category': grievance.category,
              'Priority': grievance.priority,
              'Status': grievance.status,
              'Created Date': new Date(grievance.created_at).toLocaleDateString(),
              'Resolved Date': grievance.resolved_at ? new Date(grievance.resolved_at).toLocaleDateString() : 'Not Resolved'
            };
          }) || [];
          headers = ['Grievance ID', 'Student ID', 'Student Name', 'Branch', 'Title', 'Category', 'Priority', 'Status', 'Created Date', 'Resolved Date'];
          fileName = 'grievance_analysis_report';
          break;

        case 'Faculty Workload':
          const { data: faculty } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .eq('role', 'faculty')
            .eq('is_active', true);

          // Get course assignments
          const { data: assignments } = await supabase
            .from('course_faculty_assignments')
            .select(`
              faculty_id,
              course_id,
              role,
              courses (course_code, course_name, credits)
            `);
          
          reportData = faculty?.flatMap(fac => {
            const facAssignments = assignments?.filter(a => a.faculty_id === fac.id) || [];
            return facAssignments.map((assignment: any) => ({
              'Faculty ID': fac.user_id_custom,
              'Faculty Name': fac.full_name,
              'Branch': fac.branch,
              'Course Code': assignment.courses?.course_code || 'N/A',
              'Course Name': assignment.courses?.course_name || 'N/A',
              'Credits': assignment.courses?.credits || 0,
              'Role': assignment.role
            }));
          }) || [];
          headers = ['Faculty ID', 'Faculty Name', 'Branch', 'Course Code', 'Course Name', 'Credits', 'Role'];
          fileName = 'faculty_workload_report';
          break;

        case 'Fee Report':
          const { data: fees } = await supabase
            .from('student_fee_assignments')
            .select(`
              id,
              student_id,
              structure_id,
              total_amount,
              paid_amount,
              penalty_amount,
              status
            `)
            .order('created_at', { ascending: false });

          // Get student profiles and fee structures separately
          const studentIds = fees?.map(f => f.student_id).filter(Boolean) || [];
          const structureIds = fees?.map(f => f.structure_id).filter(Boolean) || [];
          
          const { data: feeProfiles } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .in('id', studentIds);
          
          const { data: feeStructures } = await supabase
            .from('fee_structures')
            .select('id, program, batch_year, target_joining_years')
            .in('id', structureIds);
          
          reportData = fees?.map(fee => {
            const profile = feeProfiles?.find(p => p.id === fee.student_id);
            const structure = feeStructures?.find(s => s.id === fee.structure_id);
            return {
              'Assignment ID': fee.id,
              'Student ID': profile?.user_id_custom || 'N/A',
              'Student Name': profile?.full_name || 'N/A',
              'Branch': profile?.branch || 'N/A',
              'Program': structure?.program || 'N/A',
              'Target Years': structure?.target_joining_years?.join(', ') || 'N/A',
              'Batch Year': structure?.batch_year || 'N/A',
              'Total Amount': fee.total_amount,
              'Paid Amount': fee.paid_amount,
              'Penalty Amount': fee.penalty_amount,
              'Outstanding': (fee.total_amount + fee.penalty_amount) - fee.paid_amount,
              'Status': fee.status
            };
          }) || [];
          headers = ['Assignment ID', 'Student ID', 'Student Name', 'Branch', 'Program', 'Target Years', 'Batch Year', 'Total Amount', 'Paid Amount', 'Penalty Amount', 'Outstanding', 'Status'];
          fileName = 'fee_report';
          break;

        case 'Grade Report':
          const { data: grades } = await supabase
            .from('grades')
            .select(`
              student_id,
              course_id,
              grade,
              grade_numeric,
              academic_year: semester,
              is_final
            `)
            .eq('is_final', true)
            .order('semester', { ascending: false });

          // Get student profiles and courses separately
          const gradeStudentIds = grades?.map(g => g.student_id).filter(Boolean) || [];
          const gradeCourseIds = grades?.map(g => g.course_id).filter(Boolean) || [];
          
          const { data: gradeStudentProfiles } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .in('id', gradeStudentIds);
          
          const { data: gradeCourses } = await supabase
            .from('courses')
            .select('id, course_code, course_name, credits')
            .in('id', gradeCourseIds);
          
          reportData = grades?.map(grade => {
            const profile = gradeStudentProfiles?.find(p => p.id === grade.student_id);
            const course = gradeCourses?.find(c => c.id === grade.course_id);
            return {
              'Student ID': profile?.user_id_custom || 'N/A',
              'Student Name': profile?.full_name || 'N/A',
              'Branch': profile?.branch || 'N/A',
              'Course Code': course?.course_code || 'N/A',
              'Course Name': course?.course_name || 'N/A',
              'Credits': course?.credits || 0,
              'Grade': grade.grade,
              'Grade Points': grade.grade_numeric,
              'Academic Year': grade.academic_year
            };
          }) || [];
          headers = ['Student ID', 'Student Name', 'Branch', 'Course Code', 'Course Name', 'Credits', 'Grade', 'Grade Points', 'Academic Year'];
          fileName = 'grade_report';
          break;

        case 'Attendance Report':
          const { data: attendance } = await supabase
            .from('attendance_records')
            .select(`
              student_id,
              course_id,
              date,
              present
            `)
            .order('date', { ascending: false });

          // Get student profiles and courses for attendance
          const attendanceStudentIds = attendance?.map(a => a.student_id).filter(Boolean) || [];
          const attendanceCourseIds = attendance?.map(a => a.course_id).filter(Boolean) || [];
          
          const { data: attendanceStudentProfiles } = await supabase
            .from('profiles')
            .select('id, user_id_custom, full_name, branch')
            .in('id', attendanceStudentIds);
          
          const { data: attendanceCourses } = await supabase
            .from('courses')
            .select('id, course_code, course_name')
            .in('id', attendanceCourseIds);
          
          reportData = attendance?.map(record => {
            const profile = attendanceStudentProfiles?.find(p => p.id === record.student_id);
            const course = attendanceCourses?.find(c => c.id === record.course_id);
            return {
              'Student ID': profile?.user_id_custom || 'N/A',
              'Student Name': profile?.full_name || 'N/A',
              'Branch': profile?.branch || 'N/A',
              'Course Code': course?.course_code || 'N/A',
              'Course Name': course?.course_name || 'N/A',
              'Date': record.date,
              'Present': record.present ? 'Yes' : 'No'
            };
          }) || [];
          headers = ['Student ID', 'Student Name', 'Branch', 'Course Code', 'Course Name', 'Date', 'Present'];
          fileName = 'attendance_report';
          break;

        default:
          throw new Error('Unknown report type');
      }

      // Generate CSV
      const csvContent = generateCSV(reportData, headers);
      downloadCSV(csvContent, `${fileName}.csv`);

      toast({
        title: 'Report Generated',
        description: `${reportType} report has been downloaded as CSV.`,
      });

    } catch (error) {
      console.error('Error generating report:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate report',
        variant: 'destructive'
      });
    }
  };

  const generateCSV = (data: any[], headers: string[]) => {
    const csvRows = [];
    csvRows.push(headers.join(','));
    
    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        // Escape commas and quotes
        return typeof value === 'string' && (value.includes(',') || value.includes('"')) 
          ? `"${value.replace(/"/g, '""')}"` 
          : value;
      });
      csvRows.push(values.join(','));
    }
    
    return csvRows.join('\n');
  };

  const downloadCSV = (csvContent: string, filename: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">System Reports</h1>
            <p className="text-muted-foreground">
              Analytics and reporting dashboard for system insights
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => navigate('/admin/reports/leaves')} variant="outline">
              <FileText className="w-4 h-4 mr-2" />
              Leave Reports
              <ExternalLink className="w-3 h-3 ml-2" />
            </Button>
            <Button onClick={() => navigate('/admin/reports/grades')}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Grade Reports
              <ExternalLink className="w-3 h-3 ml-2" />
            </Button>
          </div>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
            <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="users">User Reports</TabsTrigger>
            <TabsTrigger value="academic">Academic Reports</TabsTrigger>
            <TabsTrigger value="financial">Financial Reports</TabsTrigger>
            <TabsTrigger value="activities">Activity Logs</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalUsers}</div>
                  <p className="text-xs text-muted-foreground">
                    {stats.totalStudents} students, {stats.totalFaculty} faculty
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Courses</CardTitle>
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.activeCourses}</div>
                  <p className="text-xs text-muted-foreground">
                    Out of {stats.totalCourses} total courses
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {stats.pendingRegistrations + stats.pendingLeaves}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {stats.pendingRegistrations} registrations, {stats.pendingLeaves} leaves
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Open Issues</CardTitle>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.openGrievances}</div>
                  <p className="text-xs text-muted-foreground">Grievances pending resolution</p>
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Reports</CardTitle>
                <CardDescription>Generate commonly requested reports</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Student Enrollment')}
                  >
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Student Enrollment</div>
                        <div className="text-sm text-muted-foreground">Current academic year data</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Course Performance')}
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Course Performance</div>
                        <div className="text-sm text-muted-foreground">Registration trends</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Faculty Workload')}
                  >
                    <div className="flex items-center gap-3">
                      <BarChart3 className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Faculty Workload</div>
                        <div className="text-sm text-muted-foreground">Course assignments</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Leave Summary')}
                  >
                    <div className="flex items-center gap-3">
                      <Calendar className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Leave Summary</div>
                        <div className="text-sm text-muted-foreground">Monthly breakdown</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Grievance Analysis')}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Grievance Analysis</div>
                        <div className="text-sm text-muted-foreground">Resolution metrics</div>
                      </div>
                    </div>
                  </Button>

                   <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('System Usage')}
                  >
                    <div className="flex items-center gap-3">
                      <TrendingUp className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">System Usage</div>
                        <div className="text-sm text-muted-foreground">Activity analytics</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Fee Report')}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Fee Report</div>
                        <div className="text-sm text-muted-foreground">Payment status & penalties</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Grade Report')}
                  >
                    <div className="flex items-center gap-3">
                      <BarChart3 className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Grade Report</div>
                        <div className="text-sm text-muted-foreground">Student performance data</div>
                      </div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() => generateReport('Attendance Report')}
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-primary" />
                      <div className="text-left">
                        <div className="font-medium">Attendance Report</div>
                        <div className="text-sm text-muted-foreground">Student attendance metrics</div>
                      </div>
                    </div>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>User Analytics</CardTitle>
                <CardDescription>Detailed user statistics and trends</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* User Distribution */}
                  <div>
                    <h4 className="font-medium mb-4">User Distribution by Role</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 border rounded-lg">
                        <div className="text-2xl font-bold text-green-600">{stats.totalStudents}</div>
                        <div className="text-sm text-muted-foreground">Students</div>
                        <div className="text-xs text-muted-foreground">
                          {((stats.totalStudents / stats.totalUsers) * 100).toFixed(1)}% of total
                        </div>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">{stats.totalFaculty}</div>
                        <div className="text-sm text-muted-foreground">Faculty</div>
                        <div className="text-xs text-muted-foreground">
                          {((stats.totalFaculty / stats.totalUsers) * 100).toFixed(1)}% of total
                        </div>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <div className="text-2xl font-bold text-purple-600">
                          {stats.totalUsers - stats.totalStudents - stats.totalFaculty}
                        </div>
                        <div className="text-sm text-muted-foreground">Staff & Admin</div>
                        <div className="text-xs text-muted-foreground">
                          {(((stats.totalUsers - stats.totalStudents - stats.totalFaculty) / stats.totalUsers) * 100).toFixed(1)}% of total
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button onClick={() => generateReport('Detailed User Report')}>
                      <Download className="h-4 w-4 mr-2" />
                      Export User Report
                    </Button>
                    <Button variant="outline" onClick={() => generateReport('User Activity Report')}>
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Activity Report
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="academic" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Academic Reports</CardTitle>
                <CardDescription>Course and academic performance analytics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Course Statistics */}
                  <div>
                    <h4 className="font-medium mb-4">Course Statistics</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div className="p-4 border rounded-lg">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium">Total Courses</span>
                            <span className="text-lg font-bold">{stats.totalCourses}</span>
                          </div>
                        </div>
                        <div className="p-4 border rounded-lg">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium">Active Courses</span>
                            <span className="text-lg font-bold text-green-600">{stats.activeCourses}</span>
                          </div>
                        </div>
                        <div className="p-4 border rounded-lg">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium">Pending Registrations</span>
                            <span className="text-lg font-bold text-orange-600">{stats.pendingRegistrations}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Button onClick={() => generateReport('Course Enrollment Report')} className="w-full justify-start">
                          <BookOpen className="h-4 w-4 mr-2" />
                          Course Enrollment Report
                        </Button>
                        <Button onClick={() => generateReport('Faculty Assignment Report')} variant="outline" className="w-full justify-start">
                          <Users className="h-4 w-4 mr-2" />
                          Faculty Assignment Report
                        </Button>
                        <Button onClick={() => generateReport('Registration Trends')} variant="outline" className="w-full justify-start">
                          <TrendingUp className="h-4 w-4 mr-2" />
                          Registration Trends
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="financial" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Financial Reports</CardTitle>
                <CardDescription>Fee collection, payments, and financial analytics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 border rounded-lg">
                      <div className="text-2xl font-bold text-green-600">₹0</div>
                      <div className="text-sm text-muted-foreground">Total Collected</div>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <div className="text-2xl font-bold text-red-600">₹0</div>
                      <div className="text-sm text-muted-foreground">Outstanding</div>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <div className="text-2xl font-bold text-orange-600">₹0</div>
                      <div className="text-sm text-muted-foreground">Penalties</div>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">0</div>
                      <div className="text-sm text-muted-foreground">Overdue Accounts</div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button onClick={() => generateReport('Fee Report')}>
                      <Download className="h-4 w-4 mr-2" />
                      Fee Collection Report
                    </Button>
                    <Button variant="outline" onClick={() => generateReport('Outstanding Fees')}>
                      <FileText className="h-4 w-4 mr-2" />
                      Outstanding Report
                    </Button>
                    <Button variant="outline" onClick={() => generateReport('Payment History')}>
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Payment History
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activities" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent System Activities</CardTitle>
                <CardDescription>Latest user actions and system events</CardDescription>
              </CardHeader>
              <CardContent>
                {recentActivities.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No recent activities to display
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Action</TableHead>
                        <TableHead>Table</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentActivities.map((activity) => (
                        <TableRow key={activity.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {activity.profiles?.full_name || 'System'}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {activity.profiles?.user_id_custom}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {activity.action}
                            </Badge>
                          </TableCell>
                          <TableCell>{activity.table_name || 'N/A'}</TableCell>
                          <TableCell>
                            {new Date(activity.created_at).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default SystemReports;