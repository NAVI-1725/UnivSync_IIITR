import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRoles } from '@/hooks/useUserRoles';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  GraduationCap, 
  Users, 
  Building, 
  Calendar, 
  FileText, 
  Settings,
  BookOpen,
  UserCheck,
  Bell,
  BarChart3,
  CreditCard,
  Home,
  MessageSquare,
  Shield,
  MapPin,
  UtensilsCrossed
} from 'lucide-react';

const Dashboard = () => {
  const { userProfile } = useAuth();
  const { permissions, loading: rolesLoading } = useUserRoles();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState({
    enrolledCourses: 0,
    attendance: 0,
    cgpa: 0,
    totalUsers: 0,
    pendingApprovals: 0,
    systemHealth: 99,
    myCourses: 0,
    students: 0,
    pendingReviews: 0
  });
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'student': return <GraduationCap className="h-5 w-5" />;
      case 'faculty': return <Users className="h-5 w-5" />;
      case 'staff': return <Building className="h-5 w-5" />;
      case 'admin': return <Settings className="h-5 w-5" />;
      default: return <Users className="h-5 w-5" />;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'student': return 'bg-primary text-primary-foreground';
      case 'faculty': return 'bg-success text-success-foreground';
      case 'staff': return 'bg-warning text-warning-foreground';
      case 'admin': return 'bg-destructive text-destructive-foreground';
      default: return 'bg-secondary text-secondary-foreground';
    }
  };

  const getQuickActions = () => {
    const role = userProfile?.role;
    
    if (role === 'admin') {
      return [
        { icon: Users, label: 'User Management', href: '/admin/users' },
        { icon: BookOpen, label: 'Course Management', href: '/admin/courses' },
        { icon: Settings, label: 'Role Management', href: '/admin/roles' },
        { icon: FileText, label: 'Leave Management', href: '/admin/leave' },
        { icon: MessageSquare, label: 'Grievance Management', href: '/admin/grievances' },
        { icon: BarChart3, label: 'System Reports', href: '/admin/reports' },
      ];
    } else if (role === 'faculty') {
      return [
        { icon: BookOpen, label: 'My Courses', href: '/faculty/courses' },
        { icon: UserCheck, label: 'Course Approvals', href: '/faculty/approvals' },
        { icon: Calendar, label: 'Attendance', href: '/faculty/attendance' },
        { icon: BarChart3, label: 'Grade Management', href: '/faculty/grades' },
        { icon: FileText, label: 'My Leave', href: '/faculty/my-leave' },
        { icon: Calendar, label: 'Leave Management', href: '/faculty/leave' },
        { icon: MessageSquare, label: 'Grievances', href: '/faculty/grievances' },
      ];
    } else if (role === 'student') {
      return [
        { icon: BookOpen, label: 'Course Registration', href: '/student/courses' },
        { icon: UserCheck, label: 'My Courses', href: '/student/courses' },
        { icon: FileText, label: 'Leave Requests', href: '/student/leave' },
        { icon: MessageSquare, label: 'Grievances', href: '/student/grievances' },
        { icon: CreditCard, label: 'Fee Management', href: '/student/fees' },
        { icon: Home, label: 'Hostel Management', href: '/student/hostel' },
      ];
    }
    
    return [
      { icon: BookOpen, label: 'Courses', href: '/hod/courses' },
      { icon: FileText, label: 'Leave Requests', href: '/hod/leave' },
      { icon: MessageSquare, label: 'Grievances', href: '/hod/grievances' },
    ];
  };

  const quickActions = getQuickActions();

  useEffect(() => {
    fetchDashboardData();
    fetchAnnouncements();
  }, [userProfile]);

  const fetchDashboardData = async () => {
    if (!userProfile?.id) return;

    try {
      if (userProfile.role === 'student') {
        // Fetch enrolled courses
        const { data: courses } = await supabase
          .from('course_registrations')
          .select('*')
          .eq('student_id', userProfile.id)
          .eq('status', 'admin_approved');

        // Fetch attendance
        const { data: attendanceData } = await supabase
          .from('attendance_records')
          .select('present')
          .eq('student_id', userProfile.id);

        const totalClasses = attendanceData?.length || 0;
        const presentClasses = attendanceData?.filter(record => record.present).length || 0;
        const attendancePercentage = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 0;

        // Fetch grades for CGPA
        const { data: grades } = await supabase
          .from('grades')
          .select('grade_numeric')
          .eq('student_id', userProfile.id)
          .eq('is_final', true);

        const avgGrade = grades?.length ? 
          grades.reduce((sum, grade) => sum + grade.grade_numeric, 0) / grades.length : 0;

        setDashboardData(prev => ({
          ...prev,
          enrolledCourses: courses?.length || 0,
          attendance: attendancePercentage,
          cgpa: Number(avgGrade.toFixed(2))
        }));
      } else if (userProfile.role === 'faculty') {
        // Fetch faculty courses
        const { data: facultyCourses } = await supabase
          .from('course_faculty_assignments')
          .select('*')
          .eq('faculty_id', userProfile.id)
          .eq('is_active', true);

        // Fetch student count
        const { data: students } = await supabase
          .from('course_registrations')
          .select('student_id')
          .in('course_id', facultyCourses?.map(fc => fc.course_id) || []);

        // Fetch pending reviews
        const { data: pendingGrades } = await supabase
          .from('grades')
          .select('*')
          .eq('faculty_id', userProfile.id)
          .eq('is_final', false);

        setDashboardData(prev => ({
          ...prev,
          myCourses: facultyCourses?.length || 0,
          students: new Set(students?.map(s => s.student_id)).size || 0,
          pendingReviews: pendingGrades?.length || 0
        }));
      } else if (userProfile.role === 'admin') {
        // Fetch total users
        const { count: usersCount } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });

        // Fetch pending approvals (leave requests, grievances, etc.)
        const { data: pendingLeave } = await supabase
          .from('leave_requests')
          .select('*')
          .eq('status', 'pending');

        const { data: pendingGrievances } = await supabase
          .from('grievances')
          .select('*')
          .eq('status', 'submitted');

        setDashboardData(prev => ({
          ...prev,
          totalUsers: usersCount || 0,
          pendingApprovals: (pendingLeave?.length || 0) + (pendingGrievances?.length || 0)
        }));
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const { data: events } = await supabase
        .from('events')
        .select('*')
        .eq('show_on_homepage', true)
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(5);

      const formattedEvents = events?.map(event => ({
        title: event.title,
        description: event.description,
        time: formatTimeAgo(new Date(event.created_at)),
        urgent: event.category === 'fest' || event.category === 'placement',
        category: event.category
      })) || [];

      setAnnouncements(formattedEvents);
    } catch (error) {
      console.error('Error fetching announcements:', error);
    }
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'fest': return 'bg-destructive/10 border-l-destructive';
      case 'placement': return 'bg-success/10 border-l-success';
      case 'circular': return 'bg-warning/10 border-l-warning';
      default: return 'bg-accent/50 border-l-primary';
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Welcome Section */}
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Welcome back, {userProfile?.full_name}!
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening in your university today.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Actions */}
          <div className="lg:col-span-2">
            <Card className="bg-gradient-card shadow-medium">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Access your most used features quickly
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {quickActions.map((action, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="h-20 flex flex-col items-center justify-center space-y-2 hover:bg-primary hover:text-primary-foreground transition-all duration-200"
                      onClick={() => navigate(action.href)}
                    >
                      <action.icon className="h-5 w-5" />
                      <span className="text-xs text-center">{action.label}</span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Stats Cards - Role Specific */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              {userProfile?.role === 'admin' ? (
                <>
                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <Users className="h-8 w-8 text-primary" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.totalUsers.toLocaleString()}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <FileText className="h-8 w-8 text-warning" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Pending Approvals</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.pendingApprovals}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <BarChart3 className="h-8 w-8 text-success" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">System Health</p>
                          <p className="text-2xl font-bold">{dashboardData.systemHealth}%</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              ) : userProfile?.role === 'faculty' ? (
                <>
                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <BookOpen className="h-8 w-8 text-primary" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">My Courses</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.myCourses}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <Users className="h-8 w-8 text-success" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Students</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.students}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <FileText className="h-8 w-8 text-warning" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Pending Reviews</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.pendingReviews}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              ) : (
                <>
                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <BookOpen className="h-8 w-8 text-primary" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Enrolled Courses</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.enrolledCourses}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <UserCheck className="h-8 w-8 text-success" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">Attendance</p>
                          <p className="text-2xl font-bold">{loading ? '...' : `${dashboardData.attendance}%`}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-card shadow-soft">
                    <CardContent className="p-6">
                      <div className="flex items-center">
                        <BarChart3 className="h-8 w-8 text-warning" />
                        <div className="ml-4">
                          <p className="text-sm font-medium text-muted-foreground">CGPA</p>
                          <p className="text-2xl font-bold">{loading ? '...' : dashboardData.cgpa || 'N/A'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </div>

          {/* Announcements */}
          <div>
            <Card className="bg-gradient-card shadow-medium">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Bell className="h-5 w-5 mr-2" />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {loading ? (
                  <div className="p-4 text-center text-muted-foreground">
                    Loading announcements...
                  </div>
                ) : announcements.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    No announcements available
                  </div>
                ) : (
                  announcements.map((announcement, index) => (
                    <div
                      key={index}
                      className={`p-4 rounded-lg border-l-4 ${getCategoryColor(announcement.category)}`}
                    >
                      <h4 className="font-medium text-sm">{announcement.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {announcement.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {announcement.time}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Profile Summary */}
            <Card className="bg-gradient-card shadow-soft mt-6">
              <CardHeader>
                <CardTitle>Profile Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">User ID</span>
                  <span className="text-sm font-medium">{userProfile?.user_id_custom}</span>
                </div>
                {!['admin', 'sub_admin'].includes(userProfile?.role) && userProfile?.branch && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Branch</span>
                    <span className="text-sm font-medium uppercase">{userProfile.branch}</span>
                  </div>
                )}
                {!['admin', 'sub_admin'].includes(userProfile?.role) && userProfile?.joining_year && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Joining Year</span>
                    <span className="text-sm font-medium">{userProfile.joining_year}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Role</span>
                  <span className="text-sm font-medium capitalize">{userProfile?.role?.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Email</span>
                  <span className="text-sm font-medium">{userProfile?.email}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Role-Based Dashboard Sections */}
        {!rolesLoading && permissions.roles.length > 1 && (
          <div className="mt-8">
            <h2 className="text-2xl font-bold text-foreground mb-4">Additional Role Panels</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Faculty Advisor Panel */}
              {permissions.isFacultyAdvisor && (
                <Card className="bg-gradient-card shadow-soft border-primary/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Shield className="h-5 w-5 mr-2 text-primary" />
                      Faculty Advisor Panel
                    </CardTitle>
                    <CardDescription>
                      Manage your assigned student batch
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/faculty/advisor-dashboard')}
                    >
                      <Users className="h-4 w-4 mr-2" />
                      View My Students
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/faculty/course-approvals')}
                    >
                      <UserCheck className="h-4 w-4 mr-2" />
                      Course Approvals
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Faculty Advisor Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Hostel Warden Panel */}
              {permissions.isHostelWarden && (
                <Card className="bg-gradient-card shadow-soft border-green-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Home className="h-5 w-5 mr-2 text-green-600" />
                      Hostel Warden Panel
                    </CardTitle>
                    <CardDescription>
                      Manage hostel operations and maintenance
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/warden/room-management')}
                    >
                      <Building className="h-4 w-4 mr-2" />
                      Room Management
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/warden/maintenance-issues')}
                    >
                      <Settings className="h-4 w-4 mr-2" />
                      Maintenance Issues
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Hostel Warden Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Head of Department Panel */}
              {permissions.isHoD && (
                <Card className="bg-gradient-card shadow-soft border-purple-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Building className="h-5 w-5 mr-2 text-purple-600" />
                      Head of Department
                    </CardTitle>
                    <CardDescription>
                      Department-level management and oversight
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/hod/courses')}
                    >
                      <BookOpen className="h-4 w-4 mr-2" />
                      Department Courses
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/hod/leave-approval')}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Leave Approvals
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      HoD Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Dean Panel */}
              {permissions.isDean && (
                <Card className="bg-gradient-card shadow-soft border-red-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Shield className="h-5 w-5 mr-2 text-red-600" />
                      Dean Panel
                    </CardTitle>
                    <CardDescription>
                      Institutional-level decision making
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/dean/analytics')}
                    >
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Institution Analytics
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/dean/leave-approval')}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Final Leave Approvals
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Dean Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Attender Panel */}
              {permissions.isAttender && (
                <Card className="bg-gradient-card shadow-soft border-blue-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <MapPin className="h-5 w-5 mr-2 text-blue-600" />
                      Attender Panel
                    </CardTitle>
                    <CardDescription>
                      Hostel maintenance and support
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/attender/maintenance-issues')}
                    >
                      <Settings className="h-4 w-4 mr-2" />
                      Maintenance Tasks
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Attender Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Accountant Panel */}
              {permissions.isAccountant && (
                <Card className="bg-gradient-card shadow-soft border-yellow-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <CreditCard className="h-5 w-5 mr-2 text-yellow-600" />
                      Accountant Panel
                    </CardTitle>
                    <CardDescription>
                      Fee management and financial operations
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/admin/fee-management')}
                    >
                      <CreditCard className="h-4 w-4 mr-2" />
                      Fee Management
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/admin/fee-reports')}
                    >
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Financial Reports
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Accountant Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

              {/* Mess Warden Panel */}
              {permissions.isMessWarden && (
                <Card className="bg-gradient-card shadow-soft border-orange-500/20">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <UtensilsCrossed className="h-5 w-5 mr-2 text-orange-600" />
                      Mess Warden Panel
                    </CardTitle>
                    <CardDescription>
                      Mess operations and management
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => navigate('/warden/mess-management')}
                    >
                      <UtensilsCrossed className="h-4 w-4 mr-2" />
                      Mess Operations
                    </Button>
                    <Badge variant="secondary" className="w-full justify-center">
                      Mess Warden Active
                    </Badge>
                  </CardContent>
                </Card>
              )}

            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Dashboard;