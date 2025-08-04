import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { 
  Calendar, 
  Search, 
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Users,
  MessageSquare,
  Loader2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';

interface LeaveRequest {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
  user_profile: {
    full_name: string;
    user_id_custom: string;
    role: string;
  };
  days_count: number;
}

interface CourseRegistration {
  id: string;
  student_id: string;
  course_id: string;
  status: string;
  registration_date: string;
  student_profile: {
    full_name: string;
    user_id_custom: string;
  };
  course: {
    course_code: string;
    course_name: string;
    credits: number;
  };
}

interface Grievance {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  created_at: string;
  user_profile: {
    full_name: string;
    user_id_custom: string;
    role: string;
  };
}

export default function HodApprovals() {
  const { userProfile } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [courseRegistrations, setCourseRegistrations] = useState<CourseRegistration[]>([]);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState<{
    type: 'leave' | 'course' | 'grievance';
    id: string;
    action: 'approve' | 'reject';
  } | null>(null);
  const [comments, setComments] = useState('');

  useEffect(() => {
    if (userProfile?.branch) {
      fetchApprovalData();
    }
  }, [userProfile]);

  const fetchApprovalData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch leave requests needing HOD approval
      const { data: leaveData, error: leaveError } = await supabase
        .from('leave_requests')
        .select(`
          *,
          profiles!leave_requests_user_id_fkey(full_name, user_id_custom, role, branch)
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (leaveError) throw leaveError;

      // Filter by branch and process
      const branchFilteredLeave = (leaveData || [])
        .filter(request => (request.profiles as any)?.branch === userProfile.branch)
        .map(request => ({
          ...request,
          user_profile: {
            full_name: (request.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (request.profiles as any)?.user_id_custom || 'Unknown',
            role: (request.profiles as any)?.role || 'Unknown'
          },
          days_count: Math.ceil((new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1
        }));

      setLeaveRequests(branchFilteredLeave);

      // Fetch course registrations needing approval
      const { data: courseData, error: courseError } = await supabase
        .from('course_registrations')
        .select(`
          *,
          profiles!course_registrations_student_id_fkey(full_name, user_id_custom, branch),
          courses!course_registrations_course_id_fkey(course_code, course_name, credits, branch)
        `)
        .eq('status', 'fa_approved')
        .order('registration_date', { ascending: false });

      if (courseError) throw courseError;

      // Filter by branch and process
      const branchFilteredCourse = (courseData || [])
        .filter(registration => (registration.profiles as any)?.branch === userProfile.branch)
        .map(registration => ({
          ...registration,
          student_profile: {
            full_name: (registration.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (registration.profiles as any)?.user_id_custom || 'Unknown'
          },
          course: {
            course_code: (registration.courses as any)?.course_code || 'Unknown',
            course_name: (registration.courses as any)?.course_name || 'Unknown',
            credits: (registration.courses as any)?.credits || 0
          }
        }));

      setCourseRegistrations(branchFilteredCourse);

      // Fetch grievances needing HOD review
      const { data: grievanceData, error: grievanceError } = await supabase
        .from('grievances')
        .select(`
          *,
          profiles!grievances_user_id_fkey(full_name, user_id_custom, role, branch)
        `)
        .in('status', ['submitted', 'under_review'])
        .order('created_at', { ascending: false });

      if (grievanceError) throw grievanceError;

      // Filter by branch and process
      const branchFilteredGrievances = (grievanceData || [])
        .filter(grievance => (grievance.profiles as any)?.branch === userProfile.branch)
        .map(grievance => ({
          ...grievance,
          user_profile: {
            full_name: (grievance.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (grievance.profiles as any)?.user_id_custom || 'Unknown',
            role: (grievance.profiles as any)?.role || 'Unknown'
          }
        }));

      setGrievances(branchFilteredGrievances);
    } catch (error: any) {
      console.error('Error fetching approval data:', error);
      toast({
        title: "Error",
        description: "Failed to load approval data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveAction = async (requestId: string, action: 'approve' | 'reject') => {
    try {
      const newStatus = action === 'approve' ? 'hod_approved' : 'rejected';
      
      const { error } = await supabase
        .from('leave_requests')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId);

      if (error) throw error;

      // Add to leave request history
      await supabase
        .from('leave_request_history')
        .insert({
          leave_request_id: requestId,
          status: newStatus,
          approved_by: userProfile?.id,
          comments: comments || null
        });

      toast({
        title: "Success",
        description: `Leave request ${action}d successfully`,
      });

      setSelectedAction(null);
      setComments('');
      fetchApprovalData();
    } catch (error: any) {
      console.error('Error updating leave request:', error);
      toast({
        title: "Error",
        description: `Failed to ${action} leave request`,
        variant: "destructive",
      });
    }
  };

  const handleCourseAction = async (registrationId: string, action: 'approve' | 'reject') => {
    try {
      const newStatus = action === 'approve' ? 'hod_approved' : 'rejected';
      
      const { error } = await supabase
        .from('course_registrations')
        .update({
          status: newStatus,
          hod_approved_by: userProfile?.id,
          hod_approved_at: new Date().toISOString()
        })
        .eq('id', registrationId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Course registration ${action}d successfully`,
      });

      setSelectedAction(null);
      setComments('');
      fetchApprovalData();
    } catch (error: any) {
      console.error('Error updating course registration:', error);
      toast({
        title: "Error",
        description: `Failed to ${action} course registration`,
        variant: "destructive",
      });
    }
  };

  const handleGrievanceAction = async (grievanceId: string, action: 'approve' | 'reject') => {
    try {
      const newStatus = action === 'approve' ? 'resolved' : 'rejected';
      
      const { error } = await supabase
        .from('grievances')
        .update({
          status: newStatus
        })
        .eq('id', grievanceId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Grievance ${action === 'approve' ? 'resolved' : 'rejected'} successfully`,
      });

      setSelectedAction(null);
      setComments('');
      fetchApprovalData();
    } catch (error: any) {
      console.error('Error updating grievance:', error);
      toast({
        title: "Error",
        description: `Failed to ${action === 'approve' ? 'resolve' : 'reject'} grievance`,
        variant: "destructive",
      });
    }
  };

  const executeAction = () => {
    if (!selectedAction) return;

    const { type, id, action } = selectedAction;
    
    switch (type) {
      case 'leave':
        handleLeaveAction(id, action);
        break;
      case 'course':
        handleCourseAction(id, action);
        break;
      case 'grievance':
        handleGrievanceAction(id, action);
        break;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
      case 'submitted':
        return 'bg-orange-100 text-orange-800';
      case 'approved':
      case 'hod_approved':
      case 'resolved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'under_review':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading approval data...</span>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">HOD Approvals</h1>
            <p className="text-muted-foreground">
              Review and approve requests for {userProfile?.branch?.toUpperCase()} department
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{leaveRequests.length}</p>
                  <p className="text-xs text-muted-foreground">Leave Requests</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{courseRegistrations.length}</p>
                  <p className="text-xs text-muted-foreground">Course Registrations</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{grievances.length}</p>
                  <p className="text-xs text-muted-foreground">Grievances</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="flex items-center space-x-2">
          <Search className="h-4 w-4" />
          <Input
            placeholder="Search approvals..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="leave">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="leave">Leave Requests ({leaveRequests.length})</TabsTrigger>
            <TabsTrigger value="courses">Course Registrations ({courseRegistrations.length})</TabsTrigger>
            <TabsTrigger value="grievances">Grievances ({grievances.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="leave">
            <Card>
              <CardHeader>
                <CardTitle>Leave Requests</CardTitle>
                <CardDescription>Pending leave requests from faculty and students</CardDescription>
              </CardHeader>
              <CardContent>
                {leaveRequests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No pending leave requests found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Applicant</TableHead>
                          <TableHead className="hidden sm:table-cell">Leave Type</TableHead>
                          <TableHead className="hidden md:table-cell">Duration</TableHead>
                          <TableHead className="hidden lg:table-cell">Reason</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leaveRequests.map((request) => (
                          <TableRow key={request.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{request.user_profile.full_name}</div>
                                <div className="text-sm text-muted-foreground">
                                  {request.user_profile.user_id_custom} • {request.user_profile.role}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant="outline">{request.leave_type}</Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <div>
                                <div className="text-sm">{request.days_count} days</div>
                                <div className="text-sm text-muted-foreground">
                                  {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              <div className="max-w-xs truncate" title={request.reason}>
                                {request.reason}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getStatusColor(request.status)}>
                                {request.status.replace('_', ' ').toUpperCase()}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex space-x-1">
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm"
                                      onClick={() => setSelectedAction({ type: 'leave', id: request.id, action: 'approve' })}
                                    >
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      Approve
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Approve Leave Request</DialogTitle>
                                      <DialogDescription>
                                        Are you sure you want to approve this leave request?
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <Textarea
                                        placeholder="Add comments (optional)"
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                      />
                                    </div>
                                    <DialogFooter>
                                      <Button variant="outline" onClick={() => setSelectedAction(null)}>
                                        Cancel
                                      </Button>
                                      <Button onClick={executeAction}>
                                        Approve
                                      </Button>
                                    </DialogFooter>
                                  </DialogContent>
                                </Dialog>
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => setSelectedAction({ type: 'leave', id: request.id, action: 'reject' })}
                                    >
                                      <XCircle className="h-4 w-4 mr-1" />
                                      Reject
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Reject Leave Request</DialogTitle>
                                      <DialogDescription>
                                        Are you sure you want to reject this leave request?
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <Textarea
                                        placeholder="Reason for rejection (required)"
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                      />
                                    </div>
                                    <DialogFooter>
                                      <Button variant="outline" onClick={() => setSelectedAction(null)}>
                                        Cancel
                                      </Button>
                                      <Button variant="destructive" onClick={executeAction}>
                                        Reject
                                      </Button>
                                    </DialogFooter>
                                  </DialogContent>
                                </Dialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Course Registrations and Grievances tabs would follow similar pattern */}
          <TabsContent value="courses">
            <Card>
              <CardHeader>
                <CardTitle>Course Registrations</CardTitle>
                <CardDescription>Student course registrations awaiting HOD approval</CardDescription>
              </CardHeader>
              <CardContent>
                {courseRegistrations.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No pending course registrations found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {courseRegistrations.map((registration) => (
                      <div key={registration.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-medium">{registration.student_profile.full_name}</div>
                            <div className="text-sm text-muted-foreground">{registration.student_profile.user_id_custom}</div>
                            <div className="text-sm mt-1">
                              <Badge variant="outline">{registration.course.course_code}</Badge>
                              <span className="ml-2">{registration.course.course_name}</span>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button size="sm" onClick={() => handleCourseAction(registration.id, 'approve')}>
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleCourseAction(registration.id, 'reject')}>
                              Reject
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="grievances">
            <Card>
              <CardHeader>
                <CardTitle>Grievances</CardTitle>
                <CardDescription>Student and faculty grievances needing review</CardDescription>
              </CardHeader>
              <CardContent>
                {grievances.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No pending grievances found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {grievances.map((grievance) => (
                      <div key={grievance.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{grievance.title}</div>
                            <div className="text-sm text-muted-foreground">
                              {grievance.user_profile.full_name} • {grievance.user_profile.role}
                            </div>
                            <div className="text-sm mt-2">{grievance.description}</div>
                            <Badge className={`mt-2 ${getStatusColor(grievance.status)}`}>
                              {grievance.status.replace('_', ' ').toUpperCase()}
                            </Badge>
                          </div>
                          <div className="flex space-x-2">
                            <Button size="sm" onClick={() => handleGrievanceAction(grievance.id, 'approve')}>
                              Resolve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleGrievanceAction(grievance.id, 'reject')}>
                              Reject
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}