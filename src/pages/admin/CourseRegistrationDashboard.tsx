import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { YearDisplay } from '@/components/ui/year-display';
import { toast } from '@/hooks/use-toast';
import { 
  Users, 
  BookOpen, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  Filter,
  Send,
  UserCheck,
  TrendingUp,
  BarChart3,
  Calendar,
  Search,
  Bell
} from 'lucide-react';

interface RegistrationSession {
  id: string;
  session_name: string;
  academic_year: number;
  deadline: string;
  status: string;
  target_joining_years: number[];
  branches: string[];
}

interface RegistrationStats {
  total_students: number;
  registered_students: number;
  pending_approvals: number;
  fa_approved: number;
  hod_approved: number;
  rejected: number;
}

interface StudentRegistration {
  id: string;
  student_id: string;
  session_id: string;
  status: string;
  registration_date: string;
  profiles: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    joining_year: number;
  };
  course_count: number;
}

const CourseRegistrationDashboard = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<RegistrationSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [stats, setStats] = useState<RegistrationStats>({
    total_students: 0,
    registered_students: 0,
    pending_approvals: 0,
    fa_approved: 0,
    hod_approved: 0,
    rejected: 0
  });
  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);
  const [unregisteredStudents, setUnregisteredStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [branchFilter, setBranchFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Notification modal
  const [notificationModal, setNotificationModal] = useState({
    isOpen: false,
    subject: '',
    message: '',
    targetStudents: [] as any[]
  });

  useEffect(() => {
    fetchSessions();
  }, []);

  useEffect(() => {
    if (selectedSession) {
      fetchSessionStats();
      fetchRegistrations();
      fetchUnregisteredStudents();
    }
  }, [selectedSession, branchFilter, yearFilter, statusFilter]);

  const fetchSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('registration_sessions')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setSessions(data || []);
      if (data && data.length > 0) {
        setSelectedSession(data[0].id);
      }
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch registration sessions',
        variant: 'destructive'
      });
    }
  };

  const fetchSessionStats = async () => {
    if (!selectedSession) return;

    try {
      const session = sessions.find(s => s.id === selectedSession);
      if (!session) return;

      // Get total eligible students
      const { data: allStudents, error: studentsError } = await supabase
        .from('profiles')
        .select('id, joining_year, branch')
        .eq('role', 'student')
        .eq('is_alumni', false)
        .in('joining_year', session.target_joining_years)
        .in('branch', session.branches as any);

      if (studentsError) throw studentsError;

      // Get registration statistics
      const { data: registrationStats, error: statsError } = await supabase
        .from('course_registrations')
        .select('student_id, status')
        .eq('session_id', selectedSession);

      if (statsError) throw statsError;

      const uniqueRegistrations = new Map();
      registrationStats?.forEach(reg => {
        if (!uniqueRegistrations.has(reg.student_id)) {
          uniqueRegistrations.set(reg.student_id, reg.status);
        }
      });

      const registeredStudents = uniqueRegistrations.size;
      const pendingApprovals = Array.from(uniqueRegistrations.values()).filter(status => status === 'pending').length;
      const faApproved = Array.from(uniqueRegistrations.values()).filter(status => status === 'fa_approved').length;
      const hodApproved = Array.from(uniqueRegistrations.values()).filter(status => status === 'hod_approved').length;
      const rejected = Array.from(uniqueRegistrations.values()).filter(status => status === 'rejected').length;

      setStats({
        total_students: allStudents?.length || 0,
        registered_students: registeredStudents,
        pending_approvals: pendingApprovals,
        fa_approved: faApproved,
        hod_approved: hodApproved,
        rejected: rejected
      });

    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchRegistrations = async () => {
    if (!selectedSession) return;

    setLoading(true);
    try {
      let query = supabase
        .from('course_registrations')
        .select(`
          id,
          student_id,
          session_id,
          status,
          registration_date,
          profiles:student_id (
            full_name,
            user_id_custom,
            branch,
            joining_year
          )
        `)
        .eq('session_id', selectedSession);

      const { data, error } = await query;

      if (error) throw error;

      // Group by student and count courses
      const studentRegistrations = new Map();
      data?.forEach(reg => {
        const studentId = reg.student_id;
        if (!studentRegistrations.has(studentId)) {
          studentRegistrations.set(studentId, {
            ...reg,
            course_count: 1
          });
        } else {
          const existing = studentRegistrations.get(studentId);
          existing.course_count += 1;
        }
      });

      let filteredRegistrations = Array.from(studentRegistrations.values());

      // Apply filters
      if (branchFilter !== 'all') {
        filteredRegistrations = filteredRegistrations.filter(reg => 
          reg.profiles?.branch === branchFilter
        );
      }

      if (yearFilter !== 'all') {
        filteredRegistrations = filteredRegistrations.filter(reg => 
          reg.profiles?.joining_year === parseInt(yearFilter)
        );
      }

      if (statusFilter !== 'all') {
        filteredRegistrations = filteredRegistrations.filter(reg => 
          reg.status === statusFilter
        );
      }

      if (searchTerm) {
        filteredRegistrations = filteredRegistrations.filter(reg =>
          reg.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          reg.profiles?.user_id_custom?.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }

      setRegistrations(filteredRegistrations);
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch registration data',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchUnregisteredStudents = async () => {
    if (!selectedSession) return;

    try {
      const session = sessions.find(s => s.id === selectedSession);
      if (!session) return;

      // Get all eligible students
      const { data: allStudents, error: studentsError } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom, branch, joining_year, email')
        .eq('role', 'student')
        .eq('is_alumni', false)
        .in('joining_year', session.target_joining_years)
        .in('branch', session.branches as any);

      if (studentsError) throw studentsError;

      // Get registered student IDs
      const { data: registered, error: regError } = await supabase
        .from('course_registrations')
        .select('student_id')
        .eq('session_id', selectedSession);

      if (regError) throw regError;

      const registeredIds = new Set(registered?.map(r => r.student_id) || []);
      const unregistered = allStudents?.filter(student => !registeredIds.has(student.id)) || [];

      setUnregisteredStudents(unregistered);
    } catch (error) {
      console.error('Error fetching unregistered students:', error);
    }
  };

  const sendBulkNotification = async () => {
    try {
      const { subject, message, targetStudents } = notificationModal;
      
      if (!subject || !message || targetStudents.length === 0) {
        toast({
          title: 'Error',
          description: 'Please fill all fields and select students',
          variant: 'destructive'
        });
        return;
      }

      // Send notifications to selected students
      for (const student of targetStudents) {
        await supabase.functions.invoke('send-notification', {
          body: {
            userId: student.id,
            title: subject,
            message: message,
            type: 'info',
            actionUrl: '/student/registration',
            sendEmail: true,
            emailSubject: subject,
            emailContent: message
          }
        });
      }

      toast({
        title: 'Success',
        description: `Notifications sent to ${targetStudents.length} students`,
      });

      setNotificationModal({
        isOpen: false,
        subject: '',
        message: '',
        targetStudents: []
      });

    } catch (error) {
      console.error('Error sending notifications:', error);
      toast({
        title: 'Error',
        description: 'Failed to send notifications',
        variant: 'destructive'
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      'pending': { variant: 'secondary' as const, label: 'Pending FA', icon: Clock },
      'fa_approved': { variant: 'default' as const, label: 'FA Approved', icon: CheckCircle },
      'hod_approved': { variant: 'default' as const, label: 'Approved', icon: CheckCircle },
      'rejected': { variant: 'destructive' as const, label: 'Rejected', icon: XCircle }
    };
    
    const config = variants[status as keyof typeof variants] || variants.pending;
    const IconComponent = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <IconComponent className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const registrationProgress = stats.total_students > 0 
    ? (stats.registered_students / stats.total_students) * 100 
    : 0;

  const approvalProgress = stats.registered_students > 0 
    ? ((stats.fa_approved + stats.hod_approved) / stats.registered_students) * 100 
    : 0;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Course Registration Dashboard</h1>
            <p className="text-muted-foreground">
              Monitor and manage student course registrations
            </p>
          </div>
          
          <Dialog open={notificationModal.isOpen} onOpenChange={(open) => 
            setNotificationModal(prev => ({ ...prev, isOpen: open }))
          }>
            <DialogTrigger asChild>
              <Button 
                onClick={() => setNotificationModal(prev => ({ 
                  ...prev, 
                  isOpen: true, 
                  targetStudents: unregisteredStudents,
                  subject: 'Course Registration Reminder',
                  message: `Dear Student,\n\nThis is a reminder to complete your course registration for the current session. The deadline is approaching.\n\nPlease log in to the ERP system and complete your registration as soon as possible.\n\nRegards,\nAcademic Office`
                }))}
              >
                <Bell className="h-4 w-4 mr-2" />
                Notify Unregistered
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Send Bulk Notification</DialogTitle>
                <DialogDescription>
                  Send notification to {notificationModal.targetStudents.length} students
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="subject">Subject</Label>
                  <Input
                    id="subject"
                    value={notificationModal.subject}
                    onChange={(e) => setNotificationModal(prev => ({
                      ...prev,
                      subject: e.target.value
                    }))}
                    placeholder="Notification subject"
                  />
                </div>
                
                <div>
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    value={notificationModal.message}
                    onChange={(e) => setNotificationModal(prev => ({
                      ...prev,
                      message: e.target.value
                    }))}
                    placeholder="Notification message"
                    rows={6}
                  />
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => 
                    setNotificationModal(prev => ({ ...prev, isOpen: false }))
                  }>
                    Cancel
                  </Button>
                  <Button onClick={sendBulkNotification}>
                    <Send className="h-4 w-4 mr-2" />
                    Send Notifications
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Session Selector */}
        <Card>
          <CardHeader>
            <CardTitle>Registration Session</CardTitle>
            <CardDescription>Select a session to view registration statistics</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedSession} onValueChange={setSelectedSession}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select registration session" />
              </SelectTrigger>
              <SelectContent>
                {sessions.map((session) => (
                  <SelectItem key={session.id} value={session.id}>
                    {session.session_name} (AY {session.academic_year}) - 
                    Deadline: {new Date(session.deadline).toLocaleDateString()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Statistics Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total_students}</div>
              <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                <Progress value={registrationProgress} className="flex-1 h-1" />
                <span>{registrationProgress.toFixed(1)}% registered</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Registered Students</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{stats.registered_students}</div>
              <p className="text-xs text-muted-foreground">
                {stats.total_students - stats.registered_students} pending registration
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">{stats.pending_approvals}</div>
              <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                <Progress value={approvalProgress} className="flex-1 h-1" />
                <span>{approvalProgress.toFixed(1)}% approved</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {stats.fa_approved + stats.hod_approved}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.rejected} rejected
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed View */}
        <Tabs defaultValue="registrations" className="space-y-4">
          <TabsList>
            <TabsTrigger value="registrations">Student Registrations</TabsTrigger>
            <TabsTrigger value="unregistered">Unregistered Students</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="registrations" className="space-y-4">
            {/* Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Filters</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 h-4 w-4 transform -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search students..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                  </div>
                  
                  <Select value={branchFilter} onValueChange={setBranchFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by branch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Branches</SelectItem>
                      <SelectItem value="cs">Computer Science</SelectItem>
                      <SelectItem value="ece">Electronics & Communication</SelectItem>
                      <SelectItem value="me">Mechanical Engineering</SelectItem>
                      <SelectItem value="ce">Civil Engineering</SelectItem>
                      <SelectItem value="ee">Electrical Engineering</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="fa_approved">FA Approved</SelectItem>
                      <SelectItem value="hod_approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Registrations Table */}
            <Card>
              <CardHeader>
                <CardTitle>Student Registrations ({registrations.length})</CardTitle>
                <CardDescription>
                  Course registration status for all students
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Branch</TableHead>
                        <TableHead>Year</TableHead>
                        <TableHead>Courses</TableHead>
                        <TableHead>Registration Date</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations.map((registration) => (
                        <TableRow key={registration.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{registration.profiles?.full_name}</div>
                              <div className="text-sm text-muted-foreground">
                                {registration.profiles?.user_id_custom}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {registration.profiles?.branch?.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <YearDisplay 
                              joiningYear={registration.profiles?.joining_year} 
                              branch={registration.profiles?.branch}
                              variant="outline"
                            />
                          </TableCell>
                          <TableCell>
                            {registration.course_count} courses
                          </TableCell>
                          <TableCell>
                            {new Date(registration.registration_date).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(registration.status)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="unregistered" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Unregistered Students ({unregisteredStudents.length})</CardTitle>
                <CardDescription>
                  Students who haven't completed course registration
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Year</TableHead>
                      <TableHead>Email</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unregisteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{student.full_name}</div>
                            <div className="text-sm text-muted-foreground">
                              {student.user_id_custom}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {student.branch?.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <YearDisplay 
                            joiningYear={student.joining_year} 
                            branch={student.branch}
                            variant="outline"
                          />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {student.email}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Registration by Branch</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {['cs', 'ece', 'me', 'ce', 'ee'].map(branch => {
                      const branchRegistrations = registrations.filter(r => r.profiles?.branch === branch);
                      const branchTotal = stats.total_students; // This would need proper calculation
                      const percentage = branchTotal > 0 ? (branchRegistrations.length / branchTotal) * 100 : 0;
                      
                      return (
                        <div key={branch} className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>{branch.toUpperCase()}</span>
                            <span>{branchRegistrations.length} students</span>
                          </div>
                          <Progress value={percentage} className="h-2" />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Approval Status Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Pending</span>
                      <Badge variant="secondary">{stats.pending_approvals}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">FA Approved</span>
                      <Badge variant="default">{stats.fa_approved}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">HOD Approved</span>
                      <Badge variant="default">{stats.hod_approved}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Rejected</span>
                      <Badge variant="destructive">{stats.rejected}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default CourseRegistrationDashboard;