import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { sendNotification, NotificationTemplates } from '@/lib/notifications';
import { Calendar, CheckCircle, XCircle, Clock, MessageSquare, FileText, Users } from 'lucide-react';

interface LeaveRequest {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
  student_name?: string;
  student_id?: string;
  student_branch?: string;
  student_year?: number;
}

const LeaveReview = () => {
  const { user } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [comments, setComments] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (user) {
      fetchLeaveRequests();
    }
  }, [user]);

  const fetchLeaveRequests = async () => {
    try {
      // First, get the faculty advisor assignments for this faculty
      const { data: assignments, error: assignmentError } = await supabase
        .from('faculty_advisor_assignments')
        .select('branch, joining_year')
        .eq('faculty_id', user?.id)
        .eq('is_active', true);

      if (assignmentError) throw assignmentError;

      if (!assignments || assignments.length === 0) {
        // No assignments - no students to view
        setLeaveRequests([]);
        setLoading(false);
        return;
      }

      // Get student IDs for assigned batches
      const studentQueries = assignments.map(assignment => 
        supabase
          .from('profiles')
          .select('id')
          .eq('role', 'student')
          .eq('branch', assignment.branch as any)
          .eq('joining_year', assignment.joining_year)
          .eq('is_alumni', false)
      );

      const studentResults = await Promise.all(studentQueries);
      const assignedStudentIds = studentResults
        .flatMap(result => result.data || [])
        .map(student => student.id);

      if (assignedStudentIds.length === 0) {
        // No students assigned
        setLeaveRequests([]);
        setLoading(false);
        return;
      }

      // Fetch leave requests only for assigned students
      const { data: leaveRequestsData, error: leaveError } = await supabase
        .from('leave_requests')
        .select('*')
        .in('user_id', assignedStudentIds)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (leaveError) throw leaveError;

      // Fetch student profiles for the requests
      const userIds = leaveRequestsData?.map(req => req.user_id) || [];
      
      if (userIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, user_id_custom, branch, year')
          .in('id', userIds);

        if (profilesError) throw profilesError;

        // Combine the data
        const enrichedRequests = leaveRequestsData?.map(request => {
          const profile = profilesData?.find(p => p.id === request.user_id);
          return {
            ...request,
            student_name: profile?.full_name || 'Unknown',
            student_id: profile?.user_id_custom || 'Unknown',
            student_branch: profile?.branch || 'Unknown',
            student_year: profile?.year || 0
          };
        }) || [];

        setLeaveRequests(enrichedRequests);
      } else {
        setLeaveRequests([]);
      }
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leave requests',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveAction = async (action: 'approved' | 'rejected') => {
    if (!selectedRequest) return;

    setProcessing(true);

    try {
      // Update leave request status
      const { error: updateError } = await supabase
        .from('leave_requests')
        .update({ status: action })
        .eq('id', selectedRequest.id);

      if (updateError) throw updateError;

      // Add to leave request history
      const { error: historyError } = await supabase
        .from('leave_request_history')
        .insert({
          leave_request_id: selectedRequest.id,
          status: action,
          approved_by: user?.id,
          comments: comments || null
        });

      if (historyError) throw historyError;

      // Send notification to student
      const notificationTemplate = action === 'approved' 
        ? NotificationTemplates.leaveApproved(
            selectedRequest.user_id,
            selectedRequest.leave_type,
            new Date(selectedRequest.start_date).toLocaleDateString(),
            new Date(selectedRequest.end_date).toLocaleDateString()
          )
        : NotificationTemplates.leaveRejected(
            selectedRequest.user_id,
            selectedRequest.leave_type,
            comments || 'No reason provided'
          );

      await sendNotification(notificationTemplate);

      toast({
        title: 'Success',
        description: `Leave request ${action} successfully`,
      });

      setSelectedRequest(null);
      setComments('');
      fetchLeaveRequests();
    } catch (error) {
      console.error('Error processing leave request:', error);
      toast({
        title: 'Error',
        description: 'Failed to process leave request',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      pending: { variant: 'secondary' as const, icon: Clock, label: 'Pending Review' },
      approved: { variant: 'default' as const, icon: CheckCircle, label: 'Approved' },
      rejected: { variant: 'destructive' as const, icon: XCircle, label: 'Rejected' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const getLeaveTypeLabel = (type: string) => {
    const types = {
      sick: 'Sick Leave',
      casual: 'Casual Leave',
      emergency: 'Emergency Leave',
      medical: 'Medical Leave',
      personal: 'Personal Leave'
    };
    return types[type as keyof typeof types] || type;
  };

  const calculateLeaveDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const timeDiff = end.getTime() - start.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Leave Review</h1>
          <p className="text-muted-foreground">
            Review and approve leave requests from your assigned students
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveRequests.length}</div>
              <p className="text-xs text-muted-foreground">Awaiting your review</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">This week: 0</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">-</div>
              <p className="text-xs text-muted-foreground">Under supervision</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Leave Requests</CardTitle>
            <CardDescription>Review and approve student leave applications</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : leaveRequests.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Pending Requests</h3>
                <p className="text-muted-foreground">All leave requests have been reviewed</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaveRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{request.student_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {request.student_id} • {request.student_branch} {request.student_year}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {calculateLeaveDays(request.start_date, request.end_date)} day(s)
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(request.status)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {new Date(request.created_at).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setSelectedRequest(request)}
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              Review
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-md">
                            <DialogHeader>
                              <DialogTitle>Review Leave Request</DialogTitle>
                              <DialogDescription>
                                Review and approve/reject this leave application
                              </DialogDescription>
                            </DialogHeader>
                            
                            {selectedRequest && (
                              <div className="space-y-4">
                                <div className="grid gap-2">
                                  <Label className="font-semibold">Student Details</Label>
                                  <div className="text-sm">
                                    <p><strong>Name:</strong> {selectedRequest.student_name}</p>
                                    <p><strong>ID:</strong> {selectedRequest.student_id}</p>
                                    <p><strong>Branch:</strong> {selectedRequest.student_branch} - Year {selectedRequest.student_year}</p>
                                  </div>
                                </div>
                                
                                <div className="grid gap-2">
                                  <Label className="font-semibold">Leave Details</Label>
                                  <div className="text-sm">
                                    <p><strong>Type:</strong> {getLeaveTypeLabel(selectedRequest.leave_type)}</p>
                                    <p><strong>Duration:</strong> {new Date(selectedRequest.start_date).toLocaleDateString()} to {new Date(selectedRequest.end_date).toLocaleDateString()}</p>
                                    <p><strong>Days:</strong> {calculateLeaveDays(selectedRequest.start_date, selectedRequest.end_date)} day(s)</p>
                                  </div>
                                </div>
                                
                                <div className="grid gap-2">
                                  <Label className="font-semibold">Reason</Label>
                                  <div className="text-sm bg-muted p-3 rounded">
                                    {selectedRequest.reason}
                                  </div>
                                </div>
                                
                                <div className="grid gap-2">
                                  <Label htmlFor="comments">Comments (Optional)</Label>
                                  <Textarea
                                    id="comments"
                                    value={comments}
                                    onChange={(e) => setComments(e.target.value)}
                                    placeholder="Add any comments or instructions..."
                                    rows={3}
                                  />
                                </div>
                                
                                <div className="flex gap-2">
                                  <Button 
                                    className="flex-1"
                                    onClick={() => handleLeaveAction('approved')}
                                    disabled={processing}
                                  >
                                    <CheckCircle className="h-4 w-4 mr-2" />
                                    {processing ? 'Processing...' : 'Approve'}
                                  </Button>
                                  <Button 
                                    variant="destructive"
                                    className="flex-1"
                                    onClick={() => handleLeaveAction('rejected')}
                                    disabled={processing}
                                  >
                                    <XCircle className="h-4 w-4 mr-2" />
                                    {processing ? 'Processing...' : 'Reject'}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default LeaveReview;