import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { BookOpen, Award, Calendar, BarChart3, CheckCircle, Clock, XCircle, AlertCircle, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface CourseRegistration {
  id: string;
  course_id: string;
  status: string;
  registration_date: string;
  courses: {
    course_code: string;
    course_name: string;
    credits: number;
    course_type: string;
  };
}

interface CreditSummary {
  total: number;
  branch: number;
  free_elective: number;
  liberal_arts: number;
}

interface WithdrawalRequest {
  id: string;
  student_id: string;
  course_id: string;
  reason: string;
  status: string;
  requested_at: string;
}

const StudentCourses = () => {
  const { user, userProfile } = useAuth();
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [creditSummary, setCreditSummary] = useState<CreditSummary>({
    total: 0,
    branch: 0,
    free_elective: 0,
    liberal_arts: 0
  });
  const [withdrawalReason, setWithdrawalReason] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<CourseRegistration | null>(null);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  useEffect(() => {
    if (user) {
      fetchMyRegistrations();
      fetchWithdrawalRequests();
    }
  }, [user]);

  const fetchMyRegistrations = async () => {
    try {
      const { data, error } = await supabase
        .from('course_registrations')
        .select(`
          *,
          courses:course_id (course_code, course_name, credits, course_type)
        `)
        .eq('student_id', user?.id)
        .order('registration_date', { ascending: false });

      if (error) throw error;
      
      const regs = (data as any) || [];
      setRegistrations(regs);
      
      // Calculate credit summary
      const summary = regs.reduce((acc: CreditSummary, reg: any) => {
        if (reg.status === 'approved' || reg.status === 'hod_approved') {
          const credits = reg.courses?.credits || 0;
          const courseType = reg.courses?.course_type || 'branch';
          
          acc.total += credits;
          
          switch (courseType) {
            case 'branch':
              acc.branch += credits;
              break;
            case 'free_elective':
              acc.free_elective += credits;
              break;
            case 'liberal_arts':
              acc.liberal_arts += credits;
              break;
          }
        }
        return acc;
      }, { total: 0, branch: 0, free_elective: 0, liberal_arts: 0 });
      
      setCreditSummary(summary);
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch your course registrations',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchWithdrawalRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('withdrawal_requests')
        .select('*')
        .eq('student_id', user?.id);

      if (error) throw error;
      setWithdrawalRequests(data || []);
    } catch (error) {
      console.error('Error fetching withdrawal requests:', error);
    }
  };

  const handleWithdrawal = async () => {
    if (!selectedCourse || !withdrawalReason.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide a reason for withdrawal',
        variant: 'destructive'
      });
      return;
    }

    setIsWithdrawing(true);
    try {
      // Check if withdrawal deadline has passed
      const { data: session, error: sessionError } = await supabase
        .from('registration_sessions')
        .select('withdrawal_deadline')
        .eq('is_active', true)
        .single();

      if (sessionError) {
        console.error('Session error:', sessionError);
      }

      if (session?.withdrawal_deadline && new Date() > new Date(session.withdrawal_deadline)) {
        toast({
          title: 'Withdrawal Deadline Passed',
          description: 'The deadline for course withdrawal has passed.',
          variant: 'destructive'
        });
        return;
      }

      // Check for existing withdrawal request
      const existingRequest = withdrawalRequests.find(
        req => req.course_id === selectedCourse.course_id && req.status === 'pending'
      );

      if (existingRequest) {
        toast({
          title: 'Request Already Exists',
          description: 'You already have a pending withdrawal request for this course.',
          variant: 'destructive'
        });
        return;
      }

      const { error } = await supabase
        .from('withdrawal_requests')
        .insert({
          student_id: user?.id,
          course_id: selectedCourse.course_id,
          reason: withdrawalReason.trim()
        });

      if (error) throw error;

      toast({
        title: 'Withdrawal Request Submitted',
        description: 'Your course withdrawal request has been submitted for review.',
      });

      // Refresh data
      fetchWithdrawalRequests();
      setWithdrawalReason('');
      setSelectedCourse(null);
    } catch (error) {
      console.error('Error submitting withdrawal request:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit withdrawal request',
        variant: 'destructive'
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  const canWithdraw = (courseRegistration: CourseRegistration) => {
    // Can only withdraw from approved courses
    if (courseRegistration.status !== 'approved' && courseRegistration.status !== 'hod_approved') {
      return false;
    }

    // Check if already has pending withdrawal request
    const existingRequest = withdrawalRequests.find(
      req => req.course_id === courseRegistration.course_id && req.status === 'pending'
    );

    return !existingRequest;
  };

  const getWithdrawalStatus = (courseId: string) => {
    return withdrawalRequests.find(req => req.course_id === courseId);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'fa_approved':
        return <AlertCircle className="h-4 w-4 text-blue-500" />;
      case 'approved':
      case 'hod_approved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: string } = {
      'pending': 'bg-yellow-100 text-yellow-800',
      'fa_approved': 'bg-blue-100 text-blue-800',
      'approved': 'bg-green-100 text-green-800',
      'hod_approved': 'bg-green-100 text-green-800',
      'rejected': 'bg-red-100 text-red-800'
    };

    const labels: { [key: string]: string } = {
      'pending': 'Pending',
      'fa_approved': 'FA Approved',
      'approved': 'Approved',
      'hod_approved': 'Approved',
      'rejected': 'Rejected'
    };

    return (
      <Badge className={variants[status] || 'bg-gray-100 text-gray-800'}>
        {labels[status] || status}
      </Badge>
    );
  };

  const getCourseTypeBadge = (courseType: string) => {
    const variants: { [key: string]: string } = {
      'branch': 'bg-blue-100 text-blue-800',
      'free_elective': 'bg-green-100 text-green-800',
      'liberal_arts': 'bg-purple-100 text-purple-800'
    };

    return (
      <Badge variant="outline" className={variants[courseType] || 'bg-gray-100 text-gray-800'}>
        {courseType.replace('_', ' ').toUpperCase()}
      </Badge>
    );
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
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Courses</h1>
          <p className="text-muted-foreground">View your enrolled courses and academic progress</p>
        </div>

        {/* Credit Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{creditSummary.total}</div>
              <p className="text-xs text-muted-foreground">Credits earned</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Branch Credits</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{creditSummary.branch}</div>
              <p className="text-xs text-muted-foreground">Core courses</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Free Electives</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{creditSummary.free_elective}</div>
              <p className="text-xs text-muted-foreground">Elective courses</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Liberal Arts</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{creditSummary.liberal_arts}</div>
              <p className="text-xs text-muted-foreground">Liberal arts</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="all" className="space-y-6">
          <TabsList>
            <TabsTrigger value="all">All Registrations</TabsTrigger>
            <TabsTrigger value="approved">Approved Courses</TabsTrigger>
            <TabsTrigger value="pending">Pending Approval</TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            <Card>
              <CardHeader>
                <CardTitle>All Course Registrations</CardTitle>
                <CardDescription>
                  Complete history of your course registration requests
                </CardDescription>
              </CardHeader>
              <CardContent>
                {registrations.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Course Registrations</h3>
                    <p className="text-muted-foreground">You haven't registered for any courses yet.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Course</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Registration Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations.map((registration) => (
                        <TableRow key={registration.id}>
                          <TableCell>
                            <div className="font-medium">{registration.courses?.course_name || 'N/A'}</div>
                            <div className="text-sm text-muted-foreground font-mono">
                              {registration.courses?.course_code || 'N/A'}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getCourseTypeBadge(registration.courses?.course_type || 'branch')}
                          </TableCell>
                          <TableCell>{registration.courses?.credits || 0}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {getStatusIcon(registration.status)}
                              {getStatusBadge(registration.status)}
                            </div>
                          </TableCell>
                          <TableCell>
                            {new Date(registration.registration_date).toLocaleDateString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="approved">
            <Card>
              <CardHeader>
                <CardTitle>Approved Courses</CardTitle>
                <CardDescription>
                  Courses you are currently enrolled in
                </CardDescription>
              </CardHeader>
              <CardContent>
                {registrations.filter(r => r.status === 'approved' || r.status === 'hod_approved').length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Approved Courses</h3>
                    <p className="text-muted-foreground">You don't have any approved courses yet.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Course</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations
                        .filter(r => r.status === 'approved' || r.status === 'hod_approved')
                        .map((registration) => (
                          <TableRow key={registration.id}>
                            <TableCell>
                              <div className="font-medium">{registration.courses?.course_name || 'N/A'}</div>
                              <div className="text-sm text-muted-foreground font-mono">
                                {registration.courses?.course_code || 'N/A'}
                              </div>
                            </TableCell>
                            <TableCell>
                              {getCourseTypeBadge(registration.courses?.course_type || 'branch')}
                            </TableCell>
                            <TableCell>{registration.courses?.credits || 0}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {getStatusIcon(registration.status)}
                                {getStatusBadge(registration.status)}
                              </div>
                            </TableCell>
                            <TableCell>
                              {(() => {
                                const withdrawalStatus = getWithdrawalStatus(registration.course_id);
                                if (withdrawalStatus) {
                                  return (
                                    <Badge 
                                      variant="outline" 
                                      className={
                                        withdrawalStatus.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                        withdrawalStatus.status === 'approved' ? 'bg-green-100 text-green-800' :
                                        'bg-red-100 text-red-800'
                                      }
                                    >
                                      Withdrawal {withdrawalStatus.status}
                                    </Badge>
                                  );
                                }
                                
                                if (canWithdraw(registration)) {
                                  return (
                                    <Dialog>
                                      <DialogTrigger asChild>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => setSelectedCourse(registration)}
                                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                        >
                                          <Trash2 className="h-4 w-4 mr-1" />
                                          Withdraw
                                        </Button>
                                      </DialogTrigger>
                                      <DialogContent>
                                        <DialogHeader>
                                          <DialogTitle>Withdraw from Course</DialogTitle>
                                          <DialogDescription>
                                            You are about to withdraw from {registration.courses?.course_name} ({registration.courses?.course_code}). 
                                            This action will require faculty approval.
                                          </DialogDescription>
                                        </DialogHeader>
                                        <div className="space-y-4 py-4">
                                          <div>
                                            <Label htmlFor="reason">Reason for Withdrawal *</Label>
                                            <Textarea
                                              id="reason"
                                              placeholder="Please provide a detailed reason for withdrawing from this course..."
                                              value={withdrawalReason}
                                              onChange={(e) => setWithdrawalReason(e.target.value)}
                                              className="mt-1"
                                            />
                                          </div>
                                        </div>
                                        <DialogFooter>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => {
                                              setSelectedCourse(null);
                                              setWithdrawalReason('');
                                            }}
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="destructive"
                                            onClick={handleWithdrawal}
                                            disabled={isWithdrawing || !withdrawalReason.trim()}
                                          >
                                            {isWithdrawing ? 'Submitting...' : 'Submit Withdrawal Request'}
                                          </Button>
                                        </DialogFooter>
                                      </DialogContent>
                                    </Dialog>
                                  );
                                }
                                
                                return <span className="text-muted-foreground text-sm">-</span>;
                              })()}
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Approvals</CardTitle>
                <CardDescription>
                  Course registrations awaiting approval
                </CardDescription>
              </CardHeader>
              <CardContent>
                {registrations.filter(r => r.status === 'pending' || r.status === 'fa_approved').length === 0 ? (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Pending Registrations</h3>
                    <p className="text-muted-foreground">All your registrations have been processed.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Course</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Registration Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations
                        .filter(r => r.status === 'pending' || r.status === 'fa_approved')
                        .map((registration) => (
                          <TableRow key={registration.id}>
                            <TableCell>
                              <div className="font-medium">{registration.courses?.course_name || 'N/A'}</div>
                              <div className="text-sm text-muted-foreground font-mono">
                                {registration.courses?.course_code || 'N/A'}
                              </div>
                            </TableCell>
                            <TableCell>
                              {getCourseTypeBadge(registration.courses?.course_type || 'branch')}
                            </TableCell>
                            <TableCell>{registration.courses?.credits || 0}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {getStatusIcon(registration.status)}
                                {getStatusBadge(registration.status)}
                              </div>
                            </TableCell>
                            <TableCell>
                              {new Date(registration.registration_date).toLocaleDateString()}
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

export default StudentCourses;