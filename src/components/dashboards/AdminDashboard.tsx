import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  GraduationCap, 
  BookOpen, 
  FileText, 
  Settings, 
  BarChart3, 
  Shield, 
  Calendar,
  TrendingUp,
  TrendingDown,
  Activity,
  MapPin,
  CreditCard,
  AlertTriangle,
  CheckCircle,
  Clock,
  MessageSquare
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useYearLogic } from '@/hooks/useYearLogic';
import { toast } from '@/hooks/use-toast';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart
} from 'recharts';

interface DashboardStats {
  totalStudents: number;
  totalFaculty: number;
  totalStaff: number;
  activeGrievances: number;
  pendingRegistrations: number;
  totalCourses: number;
  hostelOccupancy: number;
  pendingLeave: number;
  feeCollection: number;
  systemHealth: number;
}

interface ChartData {
  grievancesByCategory: { name: string; value: number; color: string }[];
  registrationsByBranch: { branch: string; students: number; registrations: number }[];
  monthlyTrends: { month: string; grievances: number; registrations: number; leave: number }[];
  userGrowth: { month: string; students: number; faculty: number }[];
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { getStudentYearDisplay } = useYearLogic();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalFaculty: 0,
    totalStaff: 0,
    activeGrievances: 0,
    pendingRegistrations: 0,
    totalCourses: 0,
    hostelOccupancy: 0,
    pendingLeave: 0,
    feeCollection: 0,
    systemHealth: 98
  });
  
  const [chartData, setChartData] = useState<ChartData>({
    grievancesByCategory: [],
    registrationsByBranch: [],
    monthlyTrends: [],
    userGrowth: []
  });

  useEffect(() => {
    fetchDashboardData();
    
    // Set up real-time subscriptions
    const grievanceChannel = supabase
      .channel('grievance-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grievances' }, () => {
        fetchDashboardData();
      })
      .subscribe();

    const profileChannel = supabase
      .channel('profile-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        fetchDashboardData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(grievanceChannel);
      supabase.removeChannel(profileChannel);
    };
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch all required data with individual queries
      const [
        { data: profiles },
        { data: grievances },
        { data: courses },
        { data: registrations },
        { data: leaveRequests },
        { data: roomAllocations },
        { data: feeAssignments }
      ] = await Promise.all([
        supabase.from('profiles').select('role, branch, created_at'),
        supabase.from('grievances').select('category, status, created_at'),
        supabase.from('courses').select('*'),
        supabase.from('course_registrations').select('status, registration_date'),
        supabase.from('leave_requests').select('status, created_at'),
        supabase.from('room_allocations').select('*'),
        supabase.from('student_fee_assignments').select('status, total_amount, paid_amount')
      ]);

      // Calculate stats
      const totalStudents = profiles?.filter(p => p.role === 'student').length || 0;
      const totalFaculty = profiles?.filter(p => p.role === 'faculty').length || 0;
      const totalStaff = profiles?.filter(p => ['staff', 'attender', 'hostel_warden'].includes(p.role)).length || 0;
      const activeGrievances = grievances?.filter(g => ['submitted', 'under_review'].includes(g.status)).length || 0;
      const pendingRegistrations = registrations?.filter((r: any) => r.status === 'pending').length || 0;
      const pendingLeave = leaveRequests?.filter(l => ['pending', 'faculty_approved'].includes(l.status)).length || 0;
      
      // Calculate fee collection percentage
      const totalFees = feeAssignments?.reduce((sum, f) => sum + (f.total_amount || 0), 0) || 1;
      const collectedFees = feeAssignments?.reduce((sum, f) => sum + (f.paid_amount || 0), 0) || 0;
      const feeCollection = Math.round((collectedFees / totalFees) * 100);

      setStats({
        totalStudents,
        totalFaculty,
        totalStaff,
        activeGrievances,
        pendingRegistrations,
        totalCourses: courses?.length || 0,
        hostelOccupancy: Math.round((roomAllocations?.length || 0) / 100 * 100), // Mock calculation
        pendingLeave,
        feeCollection,
        systemHealth: 98
      });

      // Prepare chart data
      const grievancesByCategory = [
        { name: 'Academic', value: grievances?.filter(g => g.category === 'academic').length || 0, color: COLORS[0] },
        { name: 'Hostel', value: grievances?.filter(g => g.category === 'hostel').length || 0, color: COLORS[1] },
        { name: 'Mess', value: grievances?.filter(g => g.category === 'mess').length || 0, color: COLORS[2] },
        { name: 'Library', value: grievances?.filter(g => g.category === 'library').length || 0, color: COLORS[3] },
        { name: 'Other', value: grievances?.filter(g => g.category === 'other').length || 0, color: COLORS[4] }
      ].filter(item => item.value > 0);

      const branches = ['CSE', 'ECE', 'ME', 'CE', 'EEE'];
      const registrationsByBranch = branches.map(branch => ({
        branch,
        students: profiles?.filter(p => p.role === 'student' && p.branch === branch).length || 0,
        registrations: Math.floor(Math.random() * 50) + 10 // Mock data
      }));

      // Mock monthly trends data
      const monthlyTrends = [
        { month: 'Jan', grievances: 12, registrations: 45, leave: 8 },
        { month: 'Feb', grievances: 8, registrations: 52, leave: 12 },
        { month: 'Mar', grievances: 15, registrations: 38, leave: 6 },
        { month: 'Apr', grievances: 6, registrations: 61, leave: 15 },
        { month: 'May', grievances: 10, registrations: 43, leave: 9 },
        { month: 'Jun', grievances: activeGrievances, registrations: pendingRegistrations, leave: pendingLeave }
      ];

      const userGrowth = [
        { month: 'Jan', students: 820, faculty: 118 },
        { month: 'Feb', students: 835, faculty: 120 },
        { month: 'Mar', students: 842, faculty: 122 },
        { month: 'Apr', students: 851, faculty: 123 },
        { month: 'May', students: 856, faculty: 124 },
        { month: 'Jun', students: totalStudents, faculty: totalFaculty }
      ];

      setChartData({
        grievancesByCategory,
        registrationsByBranch,
        monthlyTrends,
        userGrowth
      });

    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch dashboard data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const adminModules = [
    {
      title: 'User Management',
      description: 'Manage students, faculty, and staff',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      path: '/admin/users',
      stats: `${stats.totalStudents + stats.totalFaculty + stats.totalStaff} Users`
    },
    {
      title: 'Course Management',
      description: 'Create and manage courses',
      icon: BookOpen,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      path: '/admin/courses',
      stats: `${stats.totalCourses} Courses`
    },
    {
      title: 'Grievances',
      description: 'Handle student grievances',
      icon: MessageSquare,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      path: '/admin/grievances',
      stats: `${stats.activeGrievances} Active`
    },
    {
      title: 'Leave Management',
      description: 'Approve and track leave requests',
      icon: Calendar,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      path: '/admin/leave',
      stats: `${stats.pendingLeave} Pending`
    },
    {
      title: 'Fee Management',
      description: 'Track fee collections',
      icon: CreditCard,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      path: '/admin/fees',
      stats: `${stats.feeCollection}% Collected`
    },
    {
      title: 'Hostel Management',
      description: 'Manage hostel allocations',
      icon: MapPin,
      color: 'text-teal-600',
      bgColor: 'bg-teal-50',
      path: '/admin/hostels',
      stats: `${stats.hostelOccupancy}% Occupied`
    },
    {
      title: 'System Reports',
      description: 'Analytics and reports',
      icon: BarChart3,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      path: '/admin/reports',
      stats: 'View Reports'
    },
    {
      title: 'System Settings',
      description: 'Configure system settings',
      icon: Settings,
      color: 'text-gray-600',
      bgColor: 'bg-gray-50',
      path: '/admin/settings',
      stats: 'Configure'
    }
  ];

  const getStatIcon = (value: number, threshold: number) => {
    if (value > threshold) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (value < threshold * 0.5) return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Activity className="h-4 w-4 text-yellow-500" />;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'excellent': return 'text-green-600';
      case 'good': return 'text-blue-600';
      case 'warning': return 'text-yellow-600';
      case 'critical': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Admin Dashboard</h1>
        <div className="flex items-center gap-2 mb-2">
          <p className="text-muted-foreground">
            Welcome back, {userProfile?.full_name || 'Administrator'}
          </p>
          <Badge variant="secondary" className="bg-primary/10 text-primary border border-primary/20">
            <Shield className="h-3 w-3 mr-1" />
            System Administrator
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Real-time analytics and system overview for IIIT Raichur ERP
        </p>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
          <TabsTrigger value="system">System Health</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Key Performance Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                <GraduationCap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalStudents}</div>
                <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                  {getStatIcon(stats.totalStudents, 800)}
                  <span>Active registrations</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Faculty Members</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalFaculty}</div>
                <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                  {getStatIcon(stats.totalFaculty, 100)}
                  <span>Teaching staff</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Grievances</CardTitle>
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.activeGrievances}</div>
                <div className="flex items-center space-x-1 text-xs">
                  {stats.activeGrievances > 10 ? (
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                  ) : (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  )}
                  <span className={stats.activeGrievances > 10 ? 'text-red-500' : 'text-green-500'}>
                    {stats.activeGrievances > 10 ? 'Needs attention' : 'Under control'}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Fee Collection</CardTitle>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.feeCollection}%</div>
                <div className="flex items-center space-x-1 text-xs">
                  {stats.feeCollection > 80 ? (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
                  <span className={stats.feeCollection > 80 ? 'text-green-500' : 'text-red-500'}>
                    Collection rate
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions & Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Pending Actions</CardTitle>
                <CardDescription>Items requiring immediate attention</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-destructive/10 dark:bg-destructive/20 rounded-lg border border-destructive/20">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    <div>
                      <p className="font-medium text-foreground">Course Registrations</p>
                      <p className="text-sm text-muted-foreground">{stats.pendingRegistrations} pending approvals</p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => navigate('/admin/courses')}>
                    Review
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3 bg-warning/10 dark:bg-warning/20 rounded-lg border border-warning/20">
                  <div className="flex items-center space-x-3">
                    <Clock className="h-5 w-5 text-warning" />
                    <div>
                      <p className="font-medium text-foreground">Leave Requests</p>
                      <p className="text-sm text-muted-foreground">{stats.pendingLeave} awaiting approval</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate('/admin/leave')}>
                    Review
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3 bg-primary/10 dark:bg-primary/20 rounded-lg border border-primary/20">
                  <div className="flex items-center space-x-3">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">Active Grievances</p>
                      <p className="text-sm text-muted-foreground">{stats.activeGrievances} require resolution</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate('/admin/grievances')}>
                    Manage
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Health</CardTitle>
                <CardDescription>Overall system performance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Database</span>
                  <Badge variant="default" className="bg-green-100 text-green-800">Optimal</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">API Response</span>
                  <Badge variant="default" className="bg-green-100 text-green-800">Fast</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Storage</span>
                  <Badge variant="outline">75% Used</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Uptime</span>
                  <Badge variant="default" className="bg-green-100 text-green-800">99.9%</Badge>
                </div>
                
                <div className="pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Overall Health</span>
                    <span className="text-2xl font-bold text-green-600">{stats.systemHealth}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-600 h-2 rounded-full" 
                      style={{ width: `${stats.systemHealth}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Grievances by Category */}
            <Card>
              <CardHeader>
                <CardTitle>Grievances by Category</CardTitle>
                <CardDescription>Distribution of active grievances</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={chartData.grievancesByCategory}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {chartData.grievancesByCategory.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Monthly Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Monthly Activity Trends</CardTitle>
                <CardDescription>Grievances, registrations, and leave requests</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="grievances" stroke="#ff7300" name="Grievances" />
                    <Line type="monotone" dataKey="registrations" stroke="#387908" name="Registrations" />
                    <Line type="monotone" dataKey="leave" stroke="#8884d8" name="Leave Requests" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Branch-wise Data */}
            <Card>
              <CardHeader>
                <CardTitle>Students by Branch</CardTitle>
                <CardDescription>Current enrollment and registration activity</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData.registrationsByBranch}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="branch" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="students" fill="#8884d8" name="Total Students" />
                    <Bar dataKey="registrations" fill="#82ca9d" name="Active Registrations" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* User Growth */}
            <Card>
              <CardHeader>
                <CardTitle>User Growth Trend</CardTitle>
                <CardDescription>Student and faculty growth over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={chartData.userGrowth}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="students" 
                      stackId="1" 
                      stroke="#8884d8" 
                      fill="#8884d8" 
                      name="Students" 
                    />
                    <Area 
                      type="monotone" 
                      dataKey="faculty" 
                      stackId="1" 
                      stroke="#82ca9d" 
                      fill="#82ca9d" 
                      name="Faculty" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="modules" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {adminModules.map((module) => {
              const IconComponent = module.icon;
              return (
                <Card
                  key={module.title}
                  className="hover:shadow-lg transition-all duration-200 cursor-pointer group"
                  onClick={() => navigate(module.path)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className={`p-2 rounded-lg ${module.bgColor}`}>
                        <IconComponent className={`h-6 w-6 ${module.color}`} />
                      </div>
                      <Badge variant="secondary" className="text-xs">{module.stats}</Badge>
                    </div>
                    <CardTitle className="text-lg group-hover:text-primary transition-colors">
                      {module.title}
                    </CardTitle>
                    <CardDescription className="text-sm">
                      {module.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start p-0 h-auto text-primary hover:text-primary-foreground hover:bg-primary"
                    >
                      Access Module →
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="system" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>System Performance</CardTitle>
                <CardDescription>Real-time system metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">CPU Usage</span>
                    <span className="text-sm text-muted-foreground">23%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '23%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Memory Usage</span>
                    <span className="text-sm text-muted-foreground">67%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-green-600 h-2 rounded-full" style={{ width: '67%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Storage Usage</span>
                    <span className="text-sm text-muted-foreground">45%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-yellow-600 h-2 rounded-full" style={{ width: '45%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Network I/O</span>
                    <span className="text-sm text-muted-foreground">12%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-purple-600 h-2 rounded-full" style={{ width: '12%' }}></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent System Events</CardTitle>
                <CardDescription>Latest system activity and alerts</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Database backup completed</p>
                      <p className="text-xs text-muted-foreground">2 hours ago</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">High memory usage detected</p>
                      <p className="text-xs text-muted-foreground">4 hours ago</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Security scan completed</p>
                      <p className="text-xs text-muted-foreground">6 hours ago</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <Activity className="h-4 w-4 text-blue-500 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">System update deployed</p>
                      <p className="text-xs text-muted-foreground">1 day ago</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminDashboard;